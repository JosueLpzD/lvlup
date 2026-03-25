"use client";

import { useGameStore } from "@/lib/store/gameStore";
import { QuestCard } from "./QuestCard";
import { motion } from "framer-motion";
import { useContractStatus } from "@/hooks/blockchain";

export function ActiveQuestBoard() {
    const { habits } = useGameStore();
    // Hook centralizado — maneja weekId, status ACTIVE/SETTLED, HARD vs CUSTOM
    const contractStatus = useContractStatus();

    const activeHabits = habits;

    return (
        <div className="space-y-6" data-component="ActiveQuestBoard">
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <span className="text-2xl">📜</span> Misiones Activas
                </h2>
                <span className="text-xs text-zinc-500 uppercase tracking-widest font-bold">Hoy</span>
            </div>

            <div className="grid grid-cols-1 gap-4">
                {activeHabits.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-zinc-800 rounded-2xl text-zinc-500">
                        No hay misiones activas. ¡Añade una hábito para comenzar tu aventura!
                    </div>
                ) : (
                    activeHabits.map((habit, index) => {
                        // Usar coveredHabitIds del hook centralizado (respeta HARD y CUSTOM)
                        const isProtected = contractStatus.isActive &&
                            contractStatus.coveredHabitIds.includes(habit.id);

                        const contractInfo = isProtected ? {
                            active: true,
                            txHash: contractStatus.txHash ?? undefined,
                            // Total del depósito en wei como string (para compatibilidad con QuestCard)
                            amount: contractStatus.rawConfig?.deposit_amount,
                            depositPerHabitEth: contractStatus.depositPerHabitEth,
                            mode: contractStatus.mode,
                            status: contractStatus.rawConfig?.status,
                            settlementTxHash: contractStatus.rawConfig?.settlement_tx_hash,
                            amountReturned: contractStatus.rawConfig?.amount_returned
                        } : undefined;

                        return (
                            <motion.div
                                key={habit.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.1 }}
                            >
                                <QuestCard habit={habit} contractInfo={contractInfo} />
                            </motion.div>
                        );
                    })
                )}
            </div>
        </div>
    );
}
