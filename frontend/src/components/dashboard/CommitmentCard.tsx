'use client';

import { useState, useEffect } from 'react';
import { useContractStatus, useHabitEscrow, useWalletBalance } from '@/hooks/blockchain';
import { useSimulatedDate } from '@/hooks/useSimulatedDate';
import { useEthPrice } from '@/hooks/useEthPrice';
import { useAccount, useSwitchChain } from 'wagmi';
import { Loader2, ShieldCheck, TrendingUp, AlertTriangle, ExternalLink, Network, Settings2, Flame } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { CommitmentConfigModal } from './CommitmentConfigModal';
import { RiskAreaChart } from './RiskAreaChart';
import { timeblockService } from '@/services/timeblockService';
import { toast } from 'sonner';

import { useGameStore } from "@/lib/store/gameStore"; // Added import

export function CommitmentCard() {
    const { isConnected, chainId, address } = useAccount(); // Added address
    const { switchChain } = useSwitchChain();

    // Initialize from localStorage if available, else 1
    const [testWeekId, setTestWeekId] = useState(1);

    useEffect(() => {
        const saved = localStorage.getItem('lvlup_test_week_id');
        if (saved) setTestWeekId(parseInt(saved));
    }, []);

    // Save to localStorage whenever it changes
    useEffect(() => {
        localStorage.setItem('lvlup_test_week_id', testWeekId.toString());
        // Dispatch event for other components to listen (simple bus)
        window.dispatchEvent(new Event('weekIdChanged'));
    }, [testWeekId]);

    // --- Contract Status & Simulated Time ---
    const contractStatus = useContractStatus();
    const { isoWeek: simulatedWeek } = useSimulatedDate();

    // Para leer el depósito correcto de la blockchain, apuntamos al week_id del contrato activo.
    // Si no hay contrato activo, usamos el testWeekId para nuevos depósitos.
    const activeContractWeek = contractStatus.rawConfig?.week_id;
    const targetWeekId = (contractStatus.isActive && activeContractWeek) ? activeContractWeek : testWeekId;

    // Custom Hook with dynamic weekId — lee el depósito real del contrato inteligente
    const { depositETH, settleAndWithdraw, depositAmount, isLoading, isSuccess, hash, refetch, readError, actionType, settlementAmount } = useHabitEscrow(targetWeekId);

    const { price: ethPrice } = useEthPrice();
    const [amount, setAmount] = useState('');

    const REQUIRED_CHAIN_ID = 84532; // Base Sepolia
    const isWrongNetwork = isConnected && chainId !== REQUIRED_CHAIN_ID;

    // --- Lógica de Estado Combinado (Blockchain + Backend + Tiempo Simulado) ---
    const DUST_THRESHOLD = 0.001;
    const depositNum = parseFloat(depositAmount);

    // Contrato activo: backend dice activo Y hay fondos reales on-chain
    const hasActiveDeposit = contractStatus.isActive && depositNum >= DUST_THRESHOLD;

    const isDust = depositNum > 0 && depositNum < DUST_THRESHOLD;

    // ✅ isSettlementTime calculado dinámicamente:
    // Si la semana simulada (del DevTools) es MAYOR que la semana del contrato,
    // significa que "ya pasó" la semana → habilitar liquidación
    const isSettlementTime = hasActiveDeposit && !!activeContractWeek && (simulatedWeek > activeContractWeek);

    // --- New State for Config Modes ---
    const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

    // Use Game Store Habits instead of Timeblocks for consistency
    const { habits: storeHabits } = useGameStore();
    const [habits, setHabits] = useState<any[]>([]);
    const [stats, setStats] = useState({ completed: 0, total: 0 }); // For Risk Chart
    const [mode, setMode] = useState<'HARD' | 'CUSTOM'>('HARD');
    const [selectedHabitIds, setSelectedHabitIds] = useState<string[]>([]);
    const [pendingAmount, setPendingAmount] = useState<string>('');

    // --- Payout Preview: estado en tiempo real del rendimiento ---
    interface PayoutPreview {
        has_contract: boolean;
        total_blocks: number;
        completed_blocks: number;
        failed_blocks: number;
        pending_blocks: number;
        completion_rate: number;
        threshold: number;
        is_passing: boolean;
        estimated_return_percent: number;
    }
    const [payoutPreview, setPayoutPreview] = useState<PayoutPreview | null>(null);

    // Load Habits for the Modal (synced with Store)
    useEffect(() => {
        // Map store habits to modal format
        const mappedHabits = storeHabits.map(h => ({
            id: h.id,
            title: h.title,
            emoji: '🎯' // Default emoji since store habit might not have it yet, or use generic
        }));
        setHabits(mappedHabits);

        // Stats can stay dummy or be calculated if needed, for risk chart visualization
        // For now, let's just use Habit count
        setStats({ completed: 0, total: storeHabits.length });
    }, [storeHabits]);

    // Auto-update UI & Backend after successful transaction
    useEffect(() => {
        if (isSuccess && hash && address && actionType !== 'IDLE') {
            // 1. Refetch Contract Data
            refetch && refetch();

            // 2. Update Backend with TX Hash & Amount depending on action
            const updateBackend = async () => {
                try {
                    if (actionType === 'DEPOSIT') {
                        console.log("📝 Updating Backend with DEPOSIT Hash:", hash);
                        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
                        await fetch(`${apiUrl}/finance/config`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                user_address: address, // Real address
                                week_id: testWeekId,
                                tx_hash: hash,
                                deposit_amount: pendingAmount || amount,
                                mode: mode,
                                selected_habit_ids: selectedHabitIds
                            })
                        });
                        toast.success('¡Compromiso activado! 🔒', {
                            description: `ETH depositado para la semana ${testWeekId}. ¡Cumple tus hábitos!`,
                        });
                    } else if (actionType === 'SETTLE') {
                        console.log("🏆 Updating Backend with SETTLEMENT Hash:", hash);
                        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
                        await fetch(`${apiUrl}/finance/settlement/confirm`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                user_address: address, // Real address
                                week_id: testWeekId,
                                tx_hash: hash,
                                amount_returned: settlementAmount
                            })
                        });
                        const returnedEth = settlementAmount
                            ? (Number(settlementAmount) / 1e18).toFixed(4)
                            : '?';
                        toast.success('¡Semana completada! 🏆', {
                            description: `Recuperaste ${returnedEth} ETH. ¡Bien jugado!`,
                            duration: 6000,
                        });
                    }
                    // Force refresh of habits board
                    window.dispatchEvent(new Event('weekConfigUpdated'));
                } catch (e) {
                    console.error("Failed to update backend with TX hash:", e);
                    toast.error('Error al registrar la transacción', {
                        description: 'La tx se procesó pero no se pudo registrar. Recarga la página.',
                    });
                }
            };
            updateBackend();
        }
    }, [isSuccess, hash, refetch, testWeekId, isConnected, pendingAmount, amount, address, actionType, settlementAmount]);

    // --- Fetch Payout Preview en tiempo real ---
    // Se actualiza cuando cambia la semana, el contrato, o el usuario completa/falla un hábito
    useEffect(() => {
        if (!address || !hasActiveDeposit || !activeContractWeek) return;

        const fetchPreview = async () => {
            try {
                const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
                const res = await fetch(`${apiUrl}/finance/payout-preview/${address}/${activeContractWeek}`);
                if (res.ok) {
                    const data = await res.json();
                    setPayoutPreview(data);
                }
            } catch (e) {
                console.error("Error fetching payout preview:", e);
            }
        };

        fetchPreview();

        // Re-fetch cuando se completa un hábito (escuchar evento global)
        const handleUpdate = () => fetchPreview();
        window.addEventListener('weekConfigUpdated', handleUpdate);

        // Polling cada 10 segundos para mantener actualizado
        const interval = setInterval(fetchPreview, 10000);

        return () => {
            window.removeEventListener('weekConfigUpdated', handleUpdate);
            clearInterval(interval);
        };
    }, [address, hasActiveDeposit, activeContractWeek, simulatedWeek]);

    const handleOpenConfig = () => {
        if (!amount) return;
        setIsConfigModalOpen(true);
    };

    const handleConfirmConfig = async (selectedMode: 'HARD' | 'CUSTOM', selectedIds: string[]) => {
        if (!address) {
            alert("Conecta tu wallet primero.");
            return;
        }

        setIsConfigModalOpen(false);
        setMode(selectedMode);
        setSelectedHabitIds(selectedIds);
        setPendingAmount(amount); // Capture amount before clearing or depositing

        // 1. Guardar Config en Backend
        try {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
            await fetch(`${apiUrl}/finance/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_address: address, // Real address
                    week_id: testWeekId,
                    mode: selectedMode,
                    selected_habit_ids: selectedIds
                })
            });

            // 2. Proceder al depósito en Blockchain
            depositETH(amount);

        } catch (error) {
            console.error("Error saving config:", error);
            alert("Error guardando configuración de compromiso.");
        }
    };

    const handleAction = () => {
        if (hasActiveDeposit) {
            if (isSettlementTime) {
                settleAndWithdraw();
            } else {
                alert("Aún no termina la semana. ¡Sigue cumpliendo hábitos!");
            }
        } else {
            // First open config modal
            handleOpenConfig();
        }
    };

    return (
        <>
            <CommitmentConfigModal
                isOpen={isConfigModalOpen}
                onClose={() => setIsConfigModalOpen(false)}
                onConfirm={handleConfirmConfig}
                habits={habits}
            />

            <div className="relative w-full overflow-hidden rounded-3xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900 via-black to-zinc-900 p-6 shadow-2xl">
                {/* Background Effects */}
                <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-blue-500/10 blur-[80px]" />
                <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-purple-500/10 blur-[80px]" />

                {/* Mode Selection / Indicator */}
                <div className="absolute top-4 right-4 flex items-center gap-2">
                    {hasActiveDeposit ? (
                        // LOCKED MODE (Active Contract)
                        <div className={cn("px-3 py-1.5 rounded-full text-[10px] font-bold border flex items-center gap-1.5 backdrop-blur-sm shadow-lg",
                            mode === 'HARD' ? "bg-red-500/20 border-red-500/30 text-red-300 shadow-red-900/20" : "bg-blue-500/20 border-blue-500/30 text-blue-300 shadow-blue-900/20"
                        )}>
                            {mode === 'HARD' ? <Flame size={12} className="animate-pulse" /> : <Settings2 size={12} />}
                            {mode} MODE ACTIVO
                        </div>
                    ) : (
                        // INTERACTIVE TOGGLE (No Active Contract)
                        <div className="flex items-center bg-black/40 rounded-full p-1 border border-zinc-700/50 backdrop-blur-sm">
                            <button
                                onClick={() => setMode('HARD')}
                                className={cn(
                                    "px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 transition-all",
                                    mode === 'HARD'
                                        ? "bg-red-500 text-white shadow-lg shadow-red-900/20 scale-105"
                                        : "text-zinc-500 hover:text-zinc-300"
                                )}
                            >
                                <Flame size={10} />
                                HARD
                            </button>
                            <button
                                onClick={() => setMode('CUSTOM')}
                                className={cn(
                                    "px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 transition-all",
                                    mode === 'CUSTOM'
                                        ? "bg-blue-500 text-white shadow-lg shadow-blue-900/20 scale-105"
                                        : "text-zinc-500 hover:text-zinc-300"
                                )}
                            >
                                <Settings2 size={10} />
                                CUSTOM
                            </button>
                        </div>
                    )}
                </div>


                <div className="relative z-10 flex flex-col gap-6">
                    {/* Header */}
                    <div className="flex items-start justify-between pr-24"> {/* Padding for badges */}
                        <div>
                            <h3 className="flex items-center gap-2 text-xl font-bold text-white">
                                <ShieldCheck className="h-6 w-6 text-blue-500" />
                                Compromiso Semanal
                            </h3>
                            <p className="text-sm text-zinc-400">
                                Apuesta ETH a tus hábitos. Cumple o paga la multa.
                            </p>
                        </div>
                    </div>

                    {/* Network Warning */}
                    {isWrongNetwork && (
                        <div className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-500/10 p-4">
                            <div className="flex items-center gap-3">
                                <div className="rounded-full bg-red-500/20 p-2 text-red-400">
                                    <Network size={20} />
                                </div>
                                <div>
                                    <h4 className="text-sm font-bold text-red-400">Red Incorrecta</h4>
                                    <p className="text-xs text-red-300">Cambia a Base Sepolia para continuar.</p>
                                </div>
                            </div>
                            <button
                                onClick={() => switchChain({ chainId: REQUIRED_CHAIN_ID })}
                                className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-bold text-red-400 transition-colors hover:bg-red-500/30"
                            >
                                Cambiar Red
                            </button>
                        </div>
                    )}

                    {/* Read Error Warning (API/RPC Issues) */}
                    {readError && (
                        <div className="flex items-center justify-between rounded-xl border border-yellow-500/20 bg-yellow-500/10 p-4">
                            <div className="flex items-center gap-3">
                                <div className="rounded-full bg-yellow-500/20 p-2 text-yellow-400">
                                    <AlertTriangle size={20} />
                                </div>
                                <div>
                                    <h4 className="text-sm font-bold text-yellow-400">Error de Conexión</h4>
                                    <p className="text-xs text-yellow-300">No pudimos verificar tu contrato. Revisa tu conexión o API Key.</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Main Content */}
                    <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-black/40 p-6">
                        {hasActiveDeposit && (
                            <div className="mb-6 space-y-6">
                                {/* 1. Risk Visualization Chart */}
                                <RiskAreaChart
                                    depositAmount={parseFloat(depositAmount)}
                                    ethPrice={ethPrice}
                                    completed={stats.completed}
                                    total={stats.total}
                                    isHardMode={mode === 'HARD'}
                                />

                                {/* 2. Text Summary */}
                                <div className="text-center">
                                    <div className="text-xs font-medium text-zinc-400">
                                        Tu depósito actual: {(parseFloat(depositAmount)).toFixed(parseFloat(depositAmount) < 0.001 ? 6 : 4)} ETH (${(parseFloat(depositAmount) * ethPrice).toFixed(2)})
                                    </div>

                                    {!isSettlementTime ? (
                                        <div className="mt-4 space-y-3">
                                            {/* Mini Progress Bar: tu rendimiento actual */}
                                            {payoutPreview && payoutPreview.has_contract && payoutPreview.total_blocks > 0 && (
                                                <div className="space-y-2">
                                                    <div className="flex justify-between text-[10px] text-zinc-400">
                                                        <span>Progreso: {payoutPreview.completed_blocks}/{payoutPreview.total_blocks} completados</span>
                                                        <span className={payoutPreview.is_passing ? 'text-emerald-400' : 'text-red-400'}>
                                                            {(payoutPreview.completion_rate * 100).toFixed(0)}%
                                                        </span>
                                                    </div>
                                                    {/* Barra visual con umbral del 80% */}
                                                    <div className="relative h-2 rounded-full bg-zinc-800 overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full transition-all duration-500 ${payoutPreview.is_passing ? 'bg-emerald-500' : 'bg-red-500'}`}
                                                            style={{ width: `${Math.min(payoutPreview.completion_rate * 100, 100)}%` }}
                                                        />
                                                        {/* Línea del umbral 80% */}
                                                        <div className="absolute top-0 bottom-0 w-px bg-yellow-400/60" style={{ left: '80%' }} />
                                                    </div>
                                                    <div className="flex items-center gap-1 text-[10px]">
                                                        {payoutPreview.is_passing ? (
                                                            <span className="text-emerald-400">✅ Vas bien — recibirás el 100%</span>
                                                        ) : (
                                                            <span className="text-red-400">⚠️ Riesgo — perderías 10% ({payoutPreview.failed_blocks} fallados)</span>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                            <div className="flex items-center gap-2 text-xs text-yellow-500 justify-center">
                                                <AlertTriangle size={14} />
                                                <span>Bloqueado hasta fin de semana</span>
                                            </div>
                                        </div>
                                    ) : (
                                        /* 🏁 PANTALLA DE RESUMEN DE FIN DE SEMANA */
                                        <div className="mt-4 space-y-3">
                                            <div className="text-center text-sm font-bold text-emerald-400">
                                                🏁 ¡Semana Finalizada!
                                            </div>
                                            {payoutPreview && payoutPreview.has_contract && (
                                                <div className="space-y-2 rounded-xl border border-zinc-700/50 bg-zinc-800/30 p-3">
                                                    <div className="flex justify-between text-xs">
                                                        <span className="text-zinc-400">Completados</span>
                                                        <span className="text-emerald-400 font-bold">{payoutPreview.completed_blocks}</span>
                                                    </div>
                                                    <div className="flex justify-between text-xs">
                                                        <span className="text-zinc-400">Fallados</span>
                                                        <span className="text-red-400 font-bold">{payoutPreview.failed_blocks}</span>
                                                    </div>
                                                    <div className="flex justify-between text-xs">
                                                        <span className="text-zinc-400">Tasa</span>
                                                        <span className={`font-bold ${payoutPreview.is_passing ? 'text-emerald-400' : 'text-red-400'}`}>
                                                            {(payoutPreview.completion_rate * 100).toFixed(0)}%
                                                        </span>
                                                    </div>
                                                    <div className="border-t border-zinc-700/50 pt-2 flex justify-between text-xs">
                                                        <span className="text-zinc-400">Recibirás</span>
                                                        <span className={`font-bold ${payoutPreview.is_passing ? 'text-emerald-400' : 'text-amber-400'}`}>
                                                            {payoutPreview.estimated_return_percent}% de tu depósito
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                            <div className="text-center text-[10px] text-zinc-500">
                                                Haz click en el botón para reclamar tus fondos
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Top Up / Initial Deposit Input */}
                        {!isSettlementTime && (
                            <div className="w-full border-t border-zinc-800 pt-4">
                                <label className="mb-2 block text-xs font-bold uppercase text-zinc-500">
                                    {hasActiveDeposit ? "Añadir más fondos (Top Up)" : "Monto a Apostar (ETH)"}
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        value={amount}
                                        onChange={(e) => setAmount(e.target.value)}
                                        placeholder="0.01"
                                        className="w-full rounded-xl border border-zinc-700 bg-zinc-900/50 px-4 py-3 text-lg font-bold text-white placeholder-zinc-600 focus:border-blue-500 focus:outline-none"
                                    />
                                    <div className="absolute right-4 top-4 text-xs font-bold text-zinc-500">ETH</div>
                                </div>
                                <div className="mt-1 text-right text-xs font-medium text-zinc-500">
                                    ≈ ${amount ? (parseFloat(amount) * ethPrice).toFixed(2) : '0.00'} USD
                                </div>
                                {!hasActiveDeposit && (
                                    <p className="mt-2 text-[10px] text-zinc-500">
                                        * Si fallas tus hábitos, perderás el 10% de este monto.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Action Button */}
                    <div className="flex flex-col gap-2">
                        {isDust && !hasActiveDeposit && (
                            <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/80 px-4 py-2 text-xs">
                                <span className="text-zinc-500">
                                    Residuo detectado: <span className="text-zinc-300 font-mono">{depositNum.toFixed(6)} ETH</span>
                                </span>
                                <button
                                    onClick={() => settleAndWithdraw(true)}
                                    disabled={isLoading}
                                    className="text-red-400 hover:text-red-300 underline disabled:opacity-50"
                                >
                                    {isLoading ? 'Procesando...' : 'Retirar Todo'}
                                </button>
                            </div>
                        )}

                        <button
                            onClick={() => {
                                if (hasActiveDeposit) {
                                    if (isSettlementTime) {
                                        settleAndWithdraw();
                                    } else if (amount) {
                                        // Top Up Logic
                                        depositETH(amount);
                                        setAmount('');
                                    } else {
                                        alert("Ingresa un monto para añadir fondos.");
                                    }
                                } else {
                                    handleAction();
                                }
                            }}
                            disabled={!isConnected || isWrongNetwork || isLoading || (!hasActiveDeposit && !amount && !isSettlementTime) || !!readError}
                            className={`group relative flex w-full items-center justify-center gap-2 rounded-xl py-4 text-lg font-bold transition-all
                                ${hasActiveDeposit && isSettlementTime
                                    ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 shadow-green-900/20'
                                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-900/20'}
                                disabled:opacity-50 disabled:cursor-not-allowed shadow-lg`}
                        >
                            {isLoading ? (
                                <Loader2 className="h-5 w-5 animate-spin" />
                            ) : hasActiveDeposit ? (
                                isSettlementTime
                                    ? "Liquidar y Reclamar"
                                    : (amount ? `Confirmar Top-Up (+${amount} ETH)` : "Contrato Activo - Cumpliendo...")
                            ) : (
                                <>
                                    <TrendingUp className="h-5 w-5" />
                                    Comprometerme
                                </>
                            )}
                        </button>
                    </div>

                    {/* Debug Controls - Always Visible */}
                    <div className="mt-2 flex flex-col gap-2 border-t border-zinc-800 pt-4 relative">
                        {/* Security Warning Badge */}
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-yellow-500/20 text-yellow-500 text-[9px] font-bold px-2 py-0.5 rounded border border-yellow-500/30">
                            DEV MODE - NO EN PRODUCCIÓN
                        </div>

                        <div className="flex justify-between items-center mt-2">
                            <div className="text-[10px] font-bold uppercase text-zinc-600">🛠️ Zona de Pruebas</div>

                            {/* Test Cycle Controls */}
                            <div className="flex items-center gap-2 bg-zinc-900 rounded-lg p-1 border border-zinc-800">
                                <button
                                    onClick={() => setTestWeekId(prev => Math.max(1, prev - 1))}
                                    className="px-2 py-0.5 text-xs text-zinc-400 hover:text-white hover:bg-zinc-700 rounded transition-colors"
                                >
                                    ◀
                                </button>
                                <span className="text-xs font-mono font-bold text-blue-400 min-w-[60px] text-center">
                                    Week {testWeekId}
                                </span>
                                <button
                                    onClick={() => setTestWeekId(prev => prev + 1)}
                                    className="px-2 py-0.5 text-xs text-zinc-400 hover:text-white hover:bg-zinc-700 rounded transition-colors"
                                >
                                    ▶
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <div className="text-[10px] text-zinc-500 border border-zinc-800 rounded p-1 text-center">
                                {isSettlementTime ? '🏁 Liquidación habilitada' : '⏳ Semana en curso'}
                            </div>

                            <button
                                onClick={async () => {
                                    if (!confirm("⚠️ ¿Forzar liquidación ahora?")) return;
                                    console.log("🧪 Debug: Iniciando liquidación forzada...");
                                    try {
                                        await settleAndWithdraw(true);
                                        console.log("🧪 Debug: Liquidación solicitada con éxito.");
                                    } catch (e) {
                                        console.error("🧪 Debug Error:", e);
                                        alert("Error en liquidación: " + e);
                                    }
                                }}
                                disabled={isLoading}
                                className="text-[10px] text-red-900 hover:text-red-500 transition-colors border border-red-900/30 rounded p-1 flex items-center justify-center gap-1 disabled:opacity-50"
                            >
                                {isLoading ? <Loader2 size={10} className="animate-spin" /> : '⚡ Liquidar YA'}
                            </button>
                        </div>
                    </div>

                    {hash && (
                        <div className="text-center">
                            <a
                                href={`https://sepolia.basescan.org/tx/${hash}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs text-zinc-500 underline hover:text-blue-400"
                            >
                                Ver transacción: {hash.slice(0, 6)}...{hash.slice(-4)}
                            </a>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}

// Helper utility for classnames if not imported
function cn(...classes: (string | undefined | null | false)[]) {
    return classes.filter(Boolean).join(' ');
}
