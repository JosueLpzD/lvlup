"use client";

import { useState } from "react";
import { Bug, Clock, ChevronLeft, ChevronRight, X, Zap, RotateCcw } from "lucide-react";
import { useSimulatedDate } from "@/hooks/useSimulatedDate";
import { useContractStatus } from "@/hooks/blockchain";

// Los 7 días de la semana en español para el slider visual
const DAYS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function DevTools() {
    // Panel abierto/cerrado
    const [isOpen, setIsOpen] = useState(false);

    // Hook de fecha simulada — controla qué día "ve" toda la app
    const {
        currentDate,
        isSimulating,
        isoWeek,
        dayName,
        shortDate,
        setSimulatedDate,
        advanceDay,
        goBackDay,
        clearSimulation,
    } = useSimulatedDate();

    // Hook de contrato — para mostrar el estado visualmente
    const contractStatus = useContractStatus();

    // Calcular qué día de la semana es (0=Lun, 6=Dom)
    const dayOfWeek = (currentDate.getDay() + 6) % 7; // JS: 0=Dom, convertir a 0=Lun

    // Saltar a un día específico de la semana actual
    const jumpToDay = (targetDayIndex: number) => {
        const newDate = new Date(currentDate);
        const currentDayIndex = (newDate.getDay() + 6) % 7;
        const diff = targetDayIndex - currentDayIndex;
        newDate.setDate(newDate.getDate() + diff);
        setSimulatedDate(newDate);
    };

    // Saltar una semana completa adelante/atrás
    const jumpWeek = (direction: 1 | -1) => {
        const newDate = new Date(currentDate);
        newDate.setDate(newDate.getDate() + (7 * direction));
        setSimulatedDate(newDate);
    };

    // Determinar estado visual del contrato
    const contractWeek = contractStatus.rawConfig?.week_id;
    const isSettlementReady = contractStatus.isActive && contractWeek && isoWeek > contractWeek;

    // Botón mínimo: solo un punto rojo en la esquina
    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                className="fixed bottom-1 right-1 z-[9999] w-3 h-3 rounded-full bg-red-500/60 hover:bg-red-500 hover:scale-150 transition-all"
                aria-label="Toggle DevTools"
            />
        );
    }

    return (
        <div className="fixed bottom-4 right-4 z-[9999] w-80 rounded-2xl border border-zinc-700/50 bg-zinc-900/95 backdrop-blur-xl shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-zinc-800/50 border-b border-zinc-700/50">
                <div className="flex items-center gap-2">
                    <Clock size={16} className="text-amber-400" />
                    <span className="text-sm font-bold text-white">Time Travel</span>
                    {isSimulating && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-bold">
                            ACTIVO
                        </span>
                    )}
                </div>
                <button
                    onClick={() => setIsOpen(false)}
                    className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-700 transition-all"
                    aria-label="Cerrar panel DevTools"
                >
                    <X size={14} />
                </button>
            </div>

            {/* Contenido del panel */}
            <div className="p-4 space-y-4">
                {/* Fecha actual simulada */}
                <div className="text-center">
                    <div className="text-3xl font-black text-white capitalize">
                        {dayName}
                    </div>
                    <div className="text-sm text-zinc-400">
                        {shortDate} • Semana {isoWeek}
                    </div>
                </div>

                {/* Controles de navegación por día */}
                <div className="flex items-center justify-center gap-3">
                    <button
                        onClick={goBackDay}
                        className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 transition-all"
                        title="Día anterior"
                    >
                        <ChevronLeft size={18} />
                    </button>
                    <button
                        onClick={advanceDay}
                        className="px-4 py-2 rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 font-bold text-sm transition-all flex items-center gap-1.5"
                    >
                        <Zap size={14} />
                        Avanzar Día
                    </button>
                    {/* Spacer invisible para centrar */}
                    <div className="p-2 w-[34px] invisible" aria-hidden="true" />
                    <button
                        onClick={() => jumpWeek(1)}
                        className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 transition-all"
                        title="Siguiente semana"
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>

                {/* Slider visual de días de la semana */}
                <div className="flex gap-1">
                    {DAYS_ES.map((day, i) => (
                        <button
                            key={day}
                            onClick={() => jumpToDay(i)}
                            className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all ${i === dayOfWeek
                                ? "bg-amber-500 text-black shadow-lg shadow-amber-900/30"
                                : "bg-zinc-800 text-zinc-500 hover:bg-zinc-700 hover:text-zinc-300"
                                }`}
                        >
                            {day}
                        </button>
                    ))}
                </div>

                {/* Estado del contrato */}
                {contractStatus.isActive && (
                    <div className={`rounded-xl p-3 border text-xs space-y-1 ${isSettlementReady
                        ? "bg-green-500/10 border-green-500/30"
                        : "bg-blue-500/10 border-blue-500/30"
                        }`}>
                        <div className="font-bold flex items-center justify-between">
                            <span className={isSettlementReady ? "text-green-400" : "text-blue-400"}>
                                {isSettlementReady ? "🏁 ¡Semana finalizada!" : "🔒 Contrato Activo"}
                            </span>
                            <span className="text-zinc-500">
                                Sem. {contractWeek}
                            </span>
                        </div>
                        <div className="text-zinc-400">
                            Modo: <span className="text-white font-mono">{contractStatus.mode}</span>
                            {' • '}
                            Dep: <span className="text-white font-mono">{contractStatus.totalDepositEth} ETH</span>
                        </div>
                        <div className="text-zinc-500">
                            {contractStatus.coveredHabitIds.length} hábito(s) cubierto(s)
                        </div>
                    </div>
                )}

                {/* Botón de reset */}
                {isSimulating && (
                    <button
                        onClick={clearSimulation}
                        className="w-full py-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                    >
                        <RotateCcw size={12} />
                        Volver a Fecha Real
                    </button>
                )}
            </div>
        </div>
    );
}
