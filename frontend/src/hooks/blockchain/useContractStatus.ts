'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { formatEther } from 'viem';
import { useGameStore } from '@/lib/store/gameStore';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Forma de los datos que devuelve el backend
export interface ContractConfig {
    active: boolean;
    mode: 'HARD' | 'CUSTOM' | 'NONE';
    status?: 'ACTIVE' | 'SETTLED';
    tx_hash?: string;
    deposit_amount?: string; // en Wei como string
    selected_habit_ids?: string[];
    amount_returned?: string;
    settlement_tx_hash?: string;
    week_id?: number;
}

// Lo que el hook devuelve a los componentes
export interface ContractStatus {
    isLoading: boolean;
    // ¿Existe un contrato ACTIVO esta semana?
    isActive: boolean;
    // Modo del contrato
    mode: 'HARD' | 'CUSTOM' | 'NONE';
    // IDs de hábitos cubiertos (calculado según modo)
    coveredHabitIds: string[];
    // Depósito total en ETH (string legible)
    totalDepositEth: string;
    // Depósito por hábito en ETH (calculado)
    depositPerHabitEth: string;
    // Hash de la TX de depósito (para Etherscan)
    txHash: string | null;
    // La config raw del backend (para uso avanzado)
    rawConfig: ContractConfig | null;
    // Refetch manual
    refresh: () => void;
}

/**
 * Hook centralizado para saber qué hábitos están bajo un contrato activo.
 *
 * Lógica de cobertura:
 *  - HARD mode:   coveredHabitIds = TODOS los hábitos del usuario
 *  - CUSTOM mode: coveredHabitIds = selected_habit_ids del contrato
 *  - Sin contrato / SETTLED: coveredHabitIds = []
 */
export function useContractStatus(weekId?: number): ContractStatus {
    const { address } = useAccount();
    const { habits: allHabits } = useGameStore();

    const [config, setConfig] = useState<ContractConfig | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [resolvedWeekId, setResolvedWeekId] = useState<number>(weekId ?? 1);

    // Si no se pasa weekId explícito, leer desde localStorage (mismo patrón que CommitmentCard)
    useEffect(() => {
        if (weekId !== undefined) {
            setResolvedWeekId(weekId);
        } else {
            const saved = localStorage.getItem('lvlup_test_week_id');
            setResolvedWeekId(saved ? parseInt(saved) : 1);
        }
    }, [weekId]);

    const fetchConfig = useCallback(async () => {
        if (!address) return;
        setIsLoading(true);
        try {
            // ✅ Usa el endpoint que encuentra el contrato ACTIVO sin depender del week_id
            // Elimina el problema de mismatch entre localStorage y la semana real del contrato
            const res = await fetch(`${API_URL}/finance/active-contract/${address}`);
            if (res.ok) {
                const data: ContractConfig = await res.json();
                setConfig(data);
            } else {
                setConfig({ active: false, mode: 'NONE' });
            }
        } catch {
            setConfig({ active: false, mode: 'NONE' });
        } finally {
            setIsLoading(false);
        }
    }, [address]);

    // Fetch al montar y cuando cambia weekId o address
    useEffect(() => {
        fetchConfig();
    }, [fetchConfig]);

    // Escuchar eventos globales de cambio de semana
    useEffect(() => {
        window.addEventListener('weekIdChanged', fetchConfig);
        window.addEventListener('weekConfigUpdated', fetchConfig);
        return () => {
            window.removeEventListener('weekIdChanged', fetchConfig);
            window.removeEventListener('weekConfigUpdated', fetchConfig);
        };
    }, [fetchConfig]);

    // --- Derivar valores calculados ---

    // Un contrato es efectivamente activo si: active=true Y status ACTIVO (no SETTLED)
    const isActive =
        !!config?.active &&
        config?.status !== 'SETTLED' &&
        config?.mode !== 'NONE';

    // IDs de hábitos cubiertos según el modo
    const coveredHabitIds: string[] = (() => {
        if (!isActive) return [];
        if (config?.mode === 'HARD') {
            // HARD: cubre TODOS los hábitos del usuario
            return allHabits.map(h => h.id);
        }
        if (config?.mode === 'CUSTOM') {
            return config.selected_habit_ids ?? [];
        }
        return [];
    })();

    // Convertir depósito de Wei a ETH legible
    const totalDepositEth = (() => {
        if (!config?.deposit_amount) return '0';
        try {
            return formatEther(BigInt(config.deposit_amount));
        } catch {
            return '0';
        }
    })();

    // Depósito dividido equitativamente entre hábitos cubiertos
    const depositPerHabitEth = (() => {
        if (coveredHabitIds.length === 0 || totalDepositEth === '0') return '0';
        const perHabit = parseFloat(totalDepositEth) / coveredHabitIds.length;
        return perHabit.toFixed(4);
    })();

    return {
        isLoading,
        isActive,
        mode: config?.mode ?? 'NONE',
        coveredHabitIds,
        totalDepositEth,
        depositPerHabitEth,
        txHash: config?.tx_hash ?? null,
        rawConfig: config,
        refresh: fetchConfig,
    };
}
