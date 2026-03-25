import React, { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { DndContext, DragEndEvent, DragStartEvent, DragOverlay, PointerSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { DraggableHabitInventoryItem } from "./DraggableHabitInventoryItem";
import { DraggableTimeBlock } from "./DraggableTimeBlock";
import { DroppableHourRow } from "./DroppableHourRow";
import { DragOverlayContent } from "./DragOverlayContent";
import { Plus, Clock, Trash2, Sparkles, CheckCircle, XCircle, Settings, ChevronLeft, ChevronRight, Flame, ShieldCheck, AlertCircle, Lock, ExternalLink } from "lucide-react";
import { timeblockService, TimeBlockDTO } from "@/services/timeblockService";
import { useGameStore } from "@/lib/store/gameStore";
import { configService } from "@/services/configService";
import { emitNaviEvent } from "@/lib/naviEvents";
import { useHabitEscrow, useContractStatus } from "@/hooks/blockchain";
import { useEthPrice } from "@/hooks/useEthPrice";
import { useAccount } from 'wagmi';
import { useSimulatedDate } from "@/hooks/useSimulatedDate";
import { toast } from 'sonner';

const EMOJI_OPTIONS = ['📚', '💻', '💪', '🧘‍♂️', '🎨', '🎵', '🍳', '🧹', '💤', '🚶‍♂️', '📝', '🧠'];

// Map global attributes to visual styles
const ATTRIBUTE_STYLES: Record<string, { color: string, shadow: string }> = {
    strength: { color: 'bg-red-500/10 border-red-500/50 text-red-300', shadow: 'shadow-[0_0_15px_-3px_rgba(239,68,68,0.4)]' },
    intellect: { color: 'bg-blue-500/10 border-blue-500/50 text-blue-300', shadow: 'shadow-[0_0_15px_-3px_rgba(59,130,246,0.4)]' },
    spirit: { color: 'bg-purple-500/10 border-purple-500/50 text-purple-300', shadow: 'shadow-[0_0_15px_-3px_rgba(168,85,247,0.4)]' },
    vitality: { color: 'bg-green-500/10 border-green-500/50 text-green-300', shadow: 'shadow-[0_0_15px_-3px_rgba(34,197,94,0.4)]' },
};

interface TimeBlock {
    id: string;
    startHour: number;
    startMin: number; // 0, 15, 30, 45
    durationMin: number; // in minutes
    habitId: string;
    completed?: boolean;         // Hábito completado ✅
    failed?: boolean;            // Hábito fallado/no cumplido ❌
    hasPrompted?: boolean;       // Don't ask twice
}

export function TimeBlockPlanner() {
    const [blocks, setBlocks] = useState<TimeBlock[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Usar la fecha simulada del DevTools como punto de partida
    // Si time-travel está activo, "hoy" es la fecha simulada
    const { currentDate: simulatedToday } = useSimulatedDate();
    const [selectedDate, setSelectedDate] = useState(new Date());

    // Sincronizar selectedDate cuando cambia la fecha simulada
    useEffect(() => {
        setSelectedDate(new Date(simulatedToday));
    }, [simulatedToday]);

    // --- Contract Config Logic ---
    const { address } = useAccount();
    const { habits: globalHabits, addHabit } = useGameStore();

    // Map global habits to planner format
    const habits = globalHabits.map(h => {
        const style = ATTRIBUTE_STYLES[h.attribute] || ATTRIBUTE_STYLES['vitality'];
        return {
            id: h.id,
            title: h.title,
            emoji: h.emoji || '🎯',
            color: style.color,
            shadow: style.shadow
        };
    });

    // --- Contract Status (centralized hook) ---
    const contractStatus = useContractStatus();


    // 1. Load from API on Mount
    useEffect(() => {
        const loadBlocks = async () => {
            try {
                if (!address) return;
                const dateStr = selectedDate.toISOString().split('T')[0]; // "2026-02-05"
                const apiBlocks = await timeblockService.getByDate(dateStr, address);
                // Transform API DTO -> Frontend Block
                const transformed: TimeBlock[] = apiBlocks.map(dto => {
                    const [sh, sm] = dto.start_time.split(':').map(Number);
                    const [eh, em] = dto.end_time.split(':').map(Number);
                    const startTotal = sh * 60 + sm;
                    const endTotal = eh * 60 + em;
                    const duration = endTotal - startTotal;

                    return {
                        id: dto.id || Math.random().toString(),
                        startHour: sh,
                        startMin: sm,
                        durationMin: duration > 0 ? duration : 30,
                        habitId: dto.habit_id,
                        completed: dto.completed,
                        failed: dto.failed ?? false  // ✅ Mapear estado fallado desde la DB
                    };
                });
                setBlocks(transformed);
            } catch (error) {
                console.error("Failed to load timeblocks:", error);
            } finally {
                setIsLoading(false);
            }
        };
        loadBlocks();
    }, [selectedDate, address]); // Recargar cuando cambia la fecha o la wallet

    // Customizable Time Range State (Default 5 AM - 11 PM)
    const [config, setConfig] = useState({ startHour: 5, endHour: 21 });

    // --- FINANCIAL RISK INFO (from central hook, replaces manual weeklyConfig) ---
    const { price: ethPrice } = useEthPrice();
    const isConfigActive = contractStatus.isActive;
    const confirmedDepositEth = parseFloat(contractStatus.totalDepositEth);
    const protectedHabitIds = contractStatus.coveredHabitIds;
    const isHardMode = contractStatus.mode === 'HARD';
    const weeklyConfig = contractStatus.rawConfig; // for UI sections that still reference it directly

    // Find how many current daily blocks belong to a protected habit (or ALL if HARD mode)
    const protectedBlocks = blocks.filter(b => isHardMode || protectedHabitIds.includes(b.habitId));

    // If the contract is active, risk per block is the pool divided by protected blocks
    const riskPerBlockUsd = (isConfigActive && confirmedDepositEth > 0 && protectedBlocks.length > 0)
        ? (confirmedDepositEth * ethPrice) / protectedBlocks.length
        : 0;
    // ----------------------------
    const [isConfigOpen, setIsConfigOpen] = useState(false);

    // Cargar configuración del servidor al iniciar
    useEffect(() => {
        const loadConfig = async () => {
            try {
                const serverConfig = await configService.get();
                setConfig({
                    startHour: serverConfig.start_hour,
                    endHour: serverConfig.end_hour
                });
            } catch (error) {
                console.error("Failed to load config, using defaults:", error);
            }
        };
        loadConfig();
    }, []);

    // Función para guardar la configuración en el servidor
    const saveConfigToServer = async () => {
        try {
            await configService.save({
                start_hour: config.startHour,
                end_hour: config.endHour
            });
            console.log("[DEBUG] Config saved to server:", config);
            setIsConfigOpen(false);

            // Notificar a Navi del cambio de configuración
            emitNaviEvent({
                type: 'config-changed',
                startHour: config.startHour,
                endHour: config.endHour
            });
        } catch (error) {
            console.error("Failed to save config:", error);
        }
    };

    // Dynamic Hours Array
    const HOURS = Array.from(
        { length: config.endHour - config.startHour + 1 },
        (_, i) => config.startHour + i
    );

    // State for "Add Habit" Modal
    const [isAddHabitOpen, setIsAddHabitOpen] = useState(false);
    const [newHabitName, setNewHabitName] = useState("");
    const [newHabitIcon, setNewHabitIcon] = useState(EMOJI_OPTIONS[0]);

    // Timer & Completion Confirmation State
    const [confirmationModal, setConfirmationModal] = useState<{ isOpen: boolean; blockId: string | null; timeLeft: number }>({
        isOpen: false, blockId: null, timeLeft: 5
    });

    // 2. Heartbeat Timer (Check completion)
    useEffect(() => {
        const interval = setInterval(() => {
            const now = new Date();
            const currentTotalMin = now.getHours() * 60 + now.getMinutes();

            blocks.forEach(block => {
                if (block.completed || block.hasPrompted) return;

                const blockEnd = block.startHour * 60 + block.startMin + block.durationMin;

                // If block ended 1 minute ago (or just now)
                if (currentTotalMin >= blockEnd) {
                    setConfirmationModal({ isOpen: true, blockId: block.id, timeLeft: 5 });
                    // Mark as prompted to avoid loop
                    setBlocks(prev => prev.map(b => b.id === block.id ? { ...b, hasPrompted: true } : b));
                }
            });
        }, 10000); // Check every 10s (for responsiveness)
        return () => clearInterval(interval);
    }, [blocks]);

    // 3. Auto-Dismiss Timer Logic
    useEffect(() => {
        if (!confirmationModal.isOpen || confirmationModal.timeLeft <= 0) return;

        const timer = setInterval(() => {
            setConfirmationModal(prev => {
                if (prev.timeLeft <= 1) {
                    // Timeout reached: Auto-mark as NOT completed (or just close)
                    return { isOpen: false, blockId: null, timeLeft: 0 };
                }
                return { ...prev, timeLeft: prev.timeLeft - 1 };
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [confirmationModal.isOpen, confirmationModal.timeLeft]);

    // State for Duration Edit Modal
    const [durationModal, setDurationModal] = useState<{ isOpen: boolean; blockId: string | null; currentDuration: number }>({
        isOpen: false, blockId: null, currentDuration: 0
    });

    // State for Collision Handling
    const [collisionState, setCollisionState] = useState<{
        isOpen: boolean;
        pendingBlock: TimeBlock | null;
        conflictingIds: string[];
    }>({ isOpen: false, pendingBlock: null, conflictingIds: [] });

    // Track dragging to elevate z-index of the active row
    const [draggingBlockId, setDraggingBlockId] = useState<string | null>(null);

    // dnd-kit active drag state
    const [activeId, setActiveId] = useState<string | null>(null);
    const [activeDragType, setActiveDragType] = useState<"inventory" | "block" | null>(null);

    // Helper functions para navegación de fechas

    // Marca como fallados los bloques no completados del día que estamos dejando
    const markPreviousDayFailed = async (leavingDate: Date) => {
        if (!address) return;
        const dateStr = leavingDate.toISOString().split('T')[0];

        // 1. Actualizar estado local inmediatamente (optimistic update)
        setBlocks(prev => prev.map(b =>
            (!b.completed && !b.failed) ? { ...b, failed: true } : b
        ));

        // 2. Avisar al backend para persistir el cambio
        try {
            const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
            await fetch(`${API_URL}/timeblocks/mark-failed?user_address=${address}&date=${dateStr}`, {
                method: "PUT"
            });
        } catch (e) {
            console.error("Error marcando bloques como fallados:", e);
        }
    };

    const goToPreviousDay = () => {
        markPreviousDayFailed(selectedDate);
        const newDate = new Date(selectedDate);
        newDate.setDate(newDate.getDate() - 1);
        setSelectedDate(newDate);
    };

    const goToNextDay = () => {
        // ✅ Desbloqueado: ahora permite navegar a fechas futuras para testing
        markPreviousDayFailed(selectedDate);
        const newDate = new Date(selectedDate);
        newDate.setDate(newDate.getDate() + 1);
        setSelectedDate(newDate);
    };

    const isToday = () => {
        // Comparar contra la fecha simulada (o real si no hay simulación)
        return selectedDate.toDateString() === simulatedToday.toDateString();
    };

    const getDayLabel = (date: Date) => {
        // Usar fecha simulada como referencia en lugar de la fecha real
        const reference = simulatedToday;
        const diffTime = reference.getTime() - date.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return "Hoy";
        if (diffDays === 1) return "Ayer";
        if (diffDays === 2) return "Hace 2 días";
        if (diffDays > 2) return `Hace ${diffDays} días`;
        if (diffDays === -1) return "Mañana";
        if (diffDays < -1) return `En ${Math.abs(diffDays)} días`;
        return "Hoy";
    };

    const getCompletedCount = () => {
        const completedCount = blocks.filter(b => b.completed).length;
        return `${completedCount}/${blocks.length}`;
    };

    // Helper: Check for overlaps (Global Time)
    const checkOverlap = (newBlock: TimeBlock, excludeBlockId?: string) => {
        const newStartTotal = newBlock.startHour * 60 + newBlock.startMin;
        const newEndTotal = newStartTotal + newBlock.durationMin;

        // Find conflicting blocks across ALL hours
        return blocks.filter(b => {
            if (b.id === excludeBlockId) return false; // Ignore self when moving
            const bStartTotal = b.startHour * 60 + b.startMin;
            const bEndTotal = bStartTotal + b.durationMin;
            // Overlap formula: (StartA < EndB) and (EndA > StartB)
            return (newStartTotal < bEndTotal) && (newEndTotal > bStartTotal);
        }).map(b => b.id);
    };

    const addBlock = async (habitId: string, hour: number, minute: number = 0) => {
        // Calculate optimistic block for collision check
        const tempId = Math.random().toString(36).substr(2, 9);
        const duration = Math.max(15, Math.min(60, 60 - minute));

        const optimisticBlock: TimeBlock = {
            id: tempId,
            startHour: hour,
            startMin: minute,
            durationMin: duration,
            habitId
        };

        const conflicts = checkOverlap(optimisticBlock);

        if (conflicts.length > 0) {
            // Collision logic remains local for now
            setCollisionState({
                isOpen: true,
                pendingBlock: optimisticBlock,
                conflictingIds: conflicts
            });
        } else {
            // No collision -> Save to Backend
            try {
                if (!address) return;
                const habit = getHabitById(habitId);
                const savedDTO = await timeblockService.create({
                    habitId,
                    title: habit?.title,
                    startHour: hour,
                    startMin: minute,
                    durationMin: duration
                }, address, selectedDate.toISOString().split('T')[0]);

                // Transform back to Frontend Model
                const newBlock: TimeBlock = {
                    ...optimisticBlock,
                    id: savedDTO.id || tempId, // Use real ID
                    completed: false
                };

                setBlocks(prev => [...prev, newBlock]);

                // Notificar a Navi que se agregó un hábito
                emitNaviEvent({
                    type: 'habit-added',
                    habitName: habit?.title,
                    habitEmoji: habit?.emoji,
                    totalDuration: duration
                });
            } catch (error) {
                console.error("Failed to save block", error);
            }
        }
    };

    const handleComplete = async (id: string) => {
        // Capturar info del bloque para notificar a Navi
        const block = blocks.find(b => b.id === id);
        const habit = block ? getHabitById(block.habitId) : undefined;

        // 1. Optimistic Update
        setBlocks(prev => prev.map(b => b.id === id ? { ...b, completed: true } : b));
        setConfirmationModal({ isOpen: false, blockId: null, timeLeft: 0 });

        // 2. API Call
        try {
            if (!address) return;
            await timeblockService.updateStatus(id, true, address);

            // Toast de completado
            const completedCount = blocks.filter(b => b.completed || b.id === id).length;
            const totalCount = blocks.length;
            const habitEmoji = habit?.emoji ?? '✅';
            const habitName = habit?.title ?? 'Hábito';
            toast.success(`${habitEmoji} ${habitName} completado`, {
                description: `${completedCount}/${totalCount} bloques hoy`,
            });

            // Notificar a Navi que se completó un hábito
            if (habit) {
                emitNaviEvent({
                    type: 'habit-completed',
                    habitName: habit.title,
                    habitEmoji: habit.emoji,
                    totalDuration: block?.durationMin
                });
            }
        } catch (e) {
            console.error("Failed to complete block", e);
        }
    };

    const handleDismiss = () => {
        setConfirmationModal({ isOpen: false, blockId: null, timeLeft: 0 });
    };

    const confirmReplace = async () => {
        if (!collisionState.pendingBlock || !address) return;

        const pending = collisionState.pendingBlock;
        const toDelete = collisionState.conflictingIds;

        // Close modal immediately (optimistic UI)
        setCollisionState({ isOpen: false, pendingBlock: null, conflictingIds: [] });

        try {
            // 1. Delete the conflicting blocks from the backend
            await Promise.all(toDelete.map(id => timeblockService.delete(id, address)));

            // 2. Save the new block to the backend
            const habit = getHabitById(pending.habitId);
            const savedDTO = await timeblockService.create({
                habitId: pending.habitId,
                title: habit?.title,
                startHour: pending.startHour,
                startMin: pending.startMin,
                durationMin: pending.durationMin
            }, address, selectedDate.toISOString().split('T')[0]);

            // 3. Update local state: remove old + add the saved block with real MongoDB ID
            setBlocks(prev => {
                const cleaned = prev.filter(b => !toDelete.includes(b.id));
                return [...cleaned, {
                    ...pending,
                    id: savedDTO.id || pending.id,
                    completed: false
                }];
            });
        } catch (error) {
            console.error("Failed to replace block:", error);
            // On error, reload from DB to restore consistent state
            if (address) {
                const dateStr = selectedDate.toISOString().split('T')[0];
                const fresh = await timeblockService.getByDate(dateStr, address);
                const transformed = fresh.map(dto => {
                    const [sh, sm] = dto.start_time.split(':').map(Number);
                    const [eh, em] = dto.end_time.split(':').map(Number);
                    return {
                        id: dto.id || Math.random().toString(),
                        startHour: sh, startMin: sm,
                        durationMin: Math.max(15, (eh * 60 + em) - (sh * 60 + sm)),
                        habitId: dto.habit_id,
                        completed: dto.completed ?? false
                    };
                });
                setBlocks(transformed);
            }
        }
    };

    const cancelReplace = () => {
        setCollisionState({ isOpen: false, pendingBlock: null, conflictingIds: [] });
    };

    const updateBlockDuration = async (id: string, deltaMin: number) => {
        const block = blocks.find(b => b.id === id);
        if (!block) return;

        // Validar que el ID sea de MongoDB (24 caracteres hex) antes de persistir
        const isMongoId = /^[a-f0-9]{24}$/i.test(id);

        const habit = getHabitById(block.habitId);

        // ===== LÓGICA BIDIRECCIONAL =====
        // Si el usuario quiere EXPANDIR (+deltaMin > 0), intentamos:
        // 1. Primero expandir hacia adelante (derecha)
        // 2. Si no hay espacio adelante, expandir hacia atrás (izquierda)

        // Calcular límites hacia adelante (derecha)
        const blockEndMin = block.startMin + block.durationMin;
        const nextBlock = blocks
            .filter(b => b.startHour === block.startHour && b.startMin > block.startMin && b.id !== id)
            .sort((a, b) => a.startMin - b.startMin)[0];
        const ceilingMin = nextBlock ? nextBlock.startMin : 60;
        const spaceAhead = ceilingMin - blockEndMin;

        // Calcular límites hacia atrás (izquierda)
        const prevBlock = blocks
            .filter(b => b.startHour === block.startHour && b.startMin < block.startMin && b.id !== id)
            .sort((a, b) => b.startMin - a.startMin)[0]; // Ordenar descendente
        const floorMin = prevBlock ? (prevBlock.startMin + prevBlock.durationMin) : 0;
        const spaceBehind = block.startMin - floorMin;

        let newStartMin = block.startMin;
        let newDuration = block.durationMin;

        if (deltaMin > 0) {
            // EXPANDIR: Primero intentar hacia adelante
            if (spaceAhead >= deltaMin) {
                // Hay espacio adelante - expandir normalmente
                newDuration = block.durationMin + deltaMin;
            } else if (spaceBehind >= deltaMin) {
                // No hay espacio adelante pero SÍ hay atrás - expandir hacia izquierda
                newStartMin = block.startMin - deltaMin;
                newDuration = block.durationMin + deltaMin;
            } else if (spaceAhead > 0) {
                // Usar todo el espacio adelante disponible
                newDuration = block.durationMin + spaceAhead;
            } else if (spaceBehind > 0) {
                // Usar todo el espacio atrás disponible
                newStartMin = block.startMin - spaceBehind;
                newDuration = block.durationMin + spaceBehind;
            }
            // Si no hay espacio en ningún lado, no hacer nada
        } else {
            // REDUCIR: Simplemente reducir duración (mínimo 15 min)
            newDuration = Math.max(15, block.durationMin + deltaMin);
        }

        // Si no hubo cambio real, salir
        if (newStartMin === block.startMin && newDuration === block.durationMin) return;

        // Actualizar estado local
        setBlocks(prev => prev.map(b =>
            b.id === id
                ? { ...b, startMin: newStartMin, durationMin: newDuration }
                : b
        ));

        // Persistir en backend solo si es un ID válido de MongoDB
        if (isMongoId && address) {
            try {
                console.log('[DEBUG] Persisting duration change:', { id, startHour: block.startHour, startMin: newStartMin, duration: newDuration });
                await timeblockService.updateDuration(id, block.startHour, newStartMin, newDuration, address);
            } catch (error) {
                console.error("Failed to persist duration change:", error);
            }
        } else {
            console.warn('[DEBUG] Skipping persistence - ID is not a valid MongoDB ObjectId:', id);
        }

        // Emitir evento a Navi
        emitNaviEvent({
            type: deltaMin > 0 ? 'habit-expanded' : 'habit-reduced',
            habitName: habit?.title,
            habitEmoji: habit?.emoji,
            durationChange: deltaMin,
            totalDuration: newDuration
        });
    };

    const handleOpenDurationModal = (block: TimeBlock) => {
        setDurationModal({ isOpen: true, blockId: block.id, currentDuration: block.durationMin });
    };

    const submitCustomDuration = async () => {
        if (!durationModal.blockId) return;
        const block = blocks.find(b => b.id === durationModal.blockId);
        if (!block) return;

        // 1. Find next block in same hour to check gaps
        const nextBlock = blocks
            .filter(b => b.startHour === block.startHour && b.startMin > block.startMin && b.id !== block.id)
            .sort((a, b) => a.startMin - b.startMin)[0];

        // 2. Calculate Strict Limit
        const ceilingMin = nextBlock ? nextBlock.startMin : 60;
        const maxAllowed = ceilingMin - block.startMin;

        // 3. Clamp (Min 5 mins, Max calculated above)
        const newDuration = Math.max(5, Math.min(durationModal.currentDuration, maxAllowed));

        // 4. Actualizar estado local
        setBlocks(prev => prev.map(b => b.id === durationModal.blockId ? { ...b, durationMin: newDuration } : b));
        setDurationModal({ isOpen: false, blockId: null, currentDuration: 0 });

        // 5. Persistir en el servidor
        const isMongoId = /^[a-f0-9]{24}$/i.test(block.id);
        if (isMongoId && address) {
            try {
                await timeblockService.updateDuration(block.id, block.startHour, block.startMin, newDuration, address);
                console.log('[DEBUG] Duration saved to server:', { id: block.id, duration: newDuration });
            } catch (error) {
                console.error("Failed to persist duration from modal:", error);
            }
        }

        // 6. Emitir evento a Navi
        const habit = getHabitById(block.habitId);
        if (newDuration !== block.durationMin) {
            emitNaviEvent({
                type: newDuration > block.durationMin ? 'habit-expanded' : 'habit-reduced',
                habitName: habit?.title,
                habitEmoji: habit?.emoji,
                durationChange: newDuration - block.durationMin,
                totalDuration: newDuration
            });
        }
    };

    const removeBlock = async (id: string) => {
        // Capturar info del bloque antes de eliminarlo (para notificar a Navi)
        const blockToRemove = blocks.find(b => b.id === id);
        const habit = blockToRemove ? getHabitById(blockToRemove.habitId) : undefined;

        // Optimistic update
        setBlocks(prev => prev.filter(b => b.id !== id));

        try {
            if (!address) return;
            await timeblockService.delete(id, address);

            // Notificar a Navi que se eliminó un hábito
            if (habit) {
                emitNaviEvent({
                    type: 'habit-removed',
                    habitName: habit.title,
                    habitEmoji: habit.emoji
                });
            }
        } catch (error) {
            console.error("Failed to delete block", error);
        }
    };

    const getHabitById = (id: string) => habits.find(h => h.id === id);

    const handleCreateHabit = () => {
        if (!newHabitName.trim()) return;

        // Add to global store so it syncs with MongoDB
        addHabit({
            title: newHabitName,
            emoji: newHabitIcon,
            attribute: 'vitality', // Default attribute for generic habits
            difficulty: 'medium',
            xpValue: 10,
            isDaily: true
        });

        setNewHabitName("");
        setIsAddHabitOpen(false);
    };

    // dnd-kit sensors
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } })
    );

    const handleDragStart = (event: DragStartEvent) => {
        const { active } = event;
        setActiveId(active.id as string);
        setActiveDragType(active.data.current?.type as "inventory" | "block");
        if (active.data.current?.type === "block") {
            setDraggingBlockId(active.data.current.blockId);
        }
    };

    const handleDragEnd = (event: DragEndEvent) => {
        setActiveId(null);
        setActiveDragType(null);
        setDraggingBlockId(null);

        const { over, active } = event;
        if (!over) return;

        const hour = over.data.current?.hour as number | undefined;
        if (hour === undefined) return;

        // Calculate minute from horizontal position within the droppable
        let minute = 0;
        const overRect = over.rect;
        const activeRect = active.rect.current.translated;
        if (overRect && activeRect) {
            const centerX = (activeRect.left + activeRect.right) / 2;
            const relativeX = Math.max(0, centerX - overRect.left);
            const percent = relativeX / overRect.width;
            if (percent > 0.75) minute = 45;
            else if (percent > 0.5) minute = 30;
            else if (percent > 0.25) minute = 15;
        }

        const type = active.data.current?.type;
        if (type === "inventory") {
            const habitId = active.data.current?.habitId as string;
            addBlock(habitId, hour, minute);
        } else if (type === "block") {
            const blockId = active.data.current?.blockId as string;
            moveBlock(blockId, hour, minute);
        }
    };

    const moveBlock = (blockId: string, newHour: number, newMin: number) => {
        const block = blocks.find(b => b.id === blockId);
        if (!block) return;

        // Clamp duration if it exceeds the hour boundary
        const maxDuration = 60 - newMin;
        const clampedDuration = Math.min(block.durationMin, maxDuration);

        const updatedBlock = {
            ...block,
            startHour: newHour,
            startMin: newMin,
            durationMin: clampedDuration
        };

        // Check conflicts excluding itself
        const conflicts = checkOverlap(updatedBlock, blockId);

        if (conflicts.length > 0) {
            setCollisionState({
                isOpen: true,
                pendingBlock: updatedBlock,
                conflictingIds: conflicts
            });
        } else {
            setBlocks(prev => prev.map(b => b.id === blockId ? updatedBlock : b));
        }
    };

    const activeHabit = activeId && activeDragType === "inventory"
        ? habits.find(h => h.id === activeId.replace("inventory-", ""))
        : activeId && activeDragType === "block"
            ? getHabitById(blocks.find(b => b.id === activeId.replace("block-", ""))?.habitId ?? "")
            : undefined;
    const activeBlock = activeId && activeDragType === "block"
        ? blocks.find(b => b.id === activeId.replace("block-", ""))
        : undefined;

    return (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="flex flex-row gap-6 p-2" data-component="TimeBlockPlanner">

            {/* COMPLETION CONFIRMATION MODAL */}
            {confirmationModal.isOpen && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
                    <div className="bg-[#1e202e] border border-emerald-500/50 p-6 rounded-2xl shadow-[0_0_50px_-10px_rgba(16,185,129,0.3)] max-w-sm w-full relative overflow-hidden">
                        {/* Progress Bar Background */}
                        <div className="absolute top-0 left-0 h-1 bg-emerald-500 transition-all duration-1000 ease-linear" style={{ width: `${(confirmationModal.timeLeft / 5) * 100}%` }} />

                        <div className="flex flex-col gap-4 text-center relative z-10">
                            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto animate-bounce">
                                <CheckCircle size={32} />
                            </div>
                            <div>
                                <h3 className="text-2xl font-black text-white mb-2">¿Terminaste?</h3>
                                <p className="text-zinc-400">
                                    El tiempo de esta actividad ha terminado.<br />
                                    <span className="text-emerald-400 font-bold">¿La completaste con éxito?</span>
                                </p>
                            </div>
                            <div className="flex gap-3 mt-4">
                                <button
                                    onClick={handleDismiss}
                                    className="flex-1 py-3 rounded-xl bg-zinc-800 text-zinc-400 font-medium hover:bg-zinc-700 transition-colors"
                                >
                                    No ({confirmationModal.timeLeft}s)
                                </button>
                                <button
                                    onClick={() => confirmationModal.blockId && handleComplete(confirmationModal.blockId)}
                                    className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-500 transition-colors shadow-lg shadow-emerald-900/20"
                                >
                                    ¡SÍ!
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* COLLISION CONFIRMATION MODAL */}
            {collisionState.isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                    <div className="bg-[#1e202e] border border-zinc-700 p-6 rounded-2xl shadow-2xl max-w-sm w-full animate-in fade-in zoom-in duration-200">
                        <div className="flex flex-col gap-4 text-center">
                            <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center mx-auto">
                                <Sparkles size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white mb-2">¿Reemplazar actividad?</h3>
                                <p className="text-zinc-400 text-sm">
                                    Ya existe una actividad en ese horario. <br />
                                    ¿Quieres reemplazarla por la nueva?
                                </p>
                            </div>
                            <div className="flex gap-3 mt-2">
                                <button
                                    onClick={cancelReplace}
                                    className="flex-1 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 font-medium hover:bg-zinc-700 transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={confirmReplace}
                                    className="flex-1 py-2.5 rounded-xl bg-amber-600 text-white font-bold hover:bg-amber-500 transition-colors shadow-lg shadow-amber-900/20"
                                >
                                    Reemplazar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* 1.5. ADD HABIT MODAL */}
            {isAddHabitOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                    <div className="bg-[#1e202e] border border-zinc-700 p-6 rounded-2xl shadow-2xl max-w-sm w-full animate-in fade-in zoom-in duration-200">
                        <h3 className="text-xl font-bold text-white mb-4">Crear Nuevo Hábito</h3>
                        <div className="flex flex-col gap-4">
                            <div>
                                <label className="text-xs text-zinc-400 mb-1 block">Nombre</label>
                                <input
                                    type="text"
                                    value={newHabitName}
                                    onChange={(e) => setNewHabitName(e.target.value)}
                                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                                    placeholder="Ej: Yoga"
                                />
                            </div>
                            <div>
                                <label className="text-xs text-zinc-400 mb-1 block">Icono</label>
                                <div className="grid grid-cols-6 gap-2">
                                    {EMOJI_OPTIONS.map(emoji => (
                                        <button
                                            key={emoji}
                                            onClick={() => setNewHabitIcon(emoji)}
                                            className={cn(
                                                "w-10 h-10 rounded-lg flex items-center justify-center text-xl hover:bg-zinc-700 transition-colors",
                                                newHabitIcon === emoji ? "bg-amber-500/20 border border-amber-500" : "bg-zinc-800"
                                            )}
                                        >
                                            {emoji}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="flex gap-3 mt-4">
                                <button onClick={() => setIsAddHabitOpen(false)} className="flex-1 py-2 rounded-lg bg-zinc-800 text-zinc-300">Cancelar</button>
                                <button onClick={handleCreateHabit} className="flex-1 py-2 rounded-lg bg-amber-600 text-white font-bold">Crear</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* 1.6. CUSTOM DURATION MODAL */}
            {durationModal.isOpen && (
                <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                    <div className="bg-[#1e202e] border border-zinc-700 p-6 rounded-2xl shadow-2xl max-w-sm w-full animate-in fade-in zoom-in duration-200">
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg">
                                    <Clock size={20} />
                                </div>
                                <h3 className="text-xl font-bold text-white">Ajustar Duración</h3>
                            </div>

                            <div>
                                <label className="text-xs text-zinc-400 mb-2 block">
                                    Duración en minutos (Máx disponible: {(() => {
                                        if (!durationModal.blockId) return 60;
                                        const block = blocks.find(b => b.id === durationModal.blockId);
                                        if (!block) return 60;
                                        const nextBlock = blocks
                                            .filter(b => b.startHour === block.startHour && b.startMin > block.startMin && b.id !== block.id)
                                            .sort((a, b) => a.startMin - b.startMin)[0];
                                        return nextBlock ? nextBlock.startMin - block.startMin : 60 - block.startMin;
                                    })()})
                                </label>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => setDurationModal(prev => ({ ...prev, currentDuration: Math.max(5, prev.currentDuration - 5) }))}
                                        className="w-10 h-10 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center font-bold"
                                    >-</button>
                                    <input
                                        type="number"
                                        value={durationModal.currentDuration}
                                        onChange={(e) => setDurationModal(prev => ({ ...prev, currentDuration: Number(e.target.value) }))}
                                        className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white text-center font-mono focus:outline-none focus:border-blue-500"
                                        title="Duración en minutos"
                                    />
                                    <button
                                        onClick={() => setDurationModal(prev => ({ ...prev, currentDuration: Math.min(60, prev.currentDuration + 5) }))}
                                        className="w-10 h-10 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center font-bold"
                                    >+</button>
                                </div>
                            </div>

                            <div className="flex gap-3 mt-4">
                                <button onClick={() => setDurationModal({ isOpen: false, blockId: null, currentDuration: 0 })} className="flex-1 py-2 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700">Cancelar</button>
                                <button onClick={submitCustomDuration} className="flex-1 py-2 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-500">Confirmar</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* 1.7. CONFIGURATION MODAL */}
            {isConfigOpen && (
                <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                    <div className="bg-[#1e202e] border border-zinc-700 p-6 rounded-2xl shadow-2xl max-w-sm w-full animate-in fade-in zoom-in duration-200">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-zinc-700/50 text-zinc-200 rounded-lg">
                                <Settings size={20} />
                            </div>
                            <h3 className="text-xl font-bold text-white">Configurar Horario</h3>
                        </div>

                        <div className="flex flex-col gap-4">
                            <div>
                                <label className="text-xs text-zinc-400 mb-1 block">Hora Inicio (0-23)</label>
                                <input
                                    type="number"
                                    min="0" max="23"
                                    value={config.startHour}
                                    onChange={(e) => setConfig(prev => ({ ...prev, startHour: Math.min(Number(e.target.value), prev.endHour - 1) }))}
                                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                                    title="Hora de inicio del planificador"
                                />
                            </div>
                            <div>
                                <label className="text-xs text-zinc-400 mb-1 block">Hora Fin (0-23)</label>
                                <input
                                    type="number"
                                    min="0" max="23"
                                    value={config.endHour}
                                    onChange={(e) => setConfig(prev => ({ ...prev, endHour: Math.max(Number(e.target.value), prev.startHour + 1) }))}
                                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                                    title="Hora de fin del planificador"
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6">
                            <button onClick={() => setIsConfigOpen(false)} className="flex-1 py-2 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700">Cancelar</button>
                            <button onClick={saveConfigToServer} className="flex-1 py-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-500">Confirmar</button>
                        </div>
                    </div>
                </div>
            )}

            {/* 1. Habit Compact Palette (Sidebar) - Ajustado para responsive */}
            <div className="w-16 md:w-20 flex flex-col items-center gap-4 bg-[#181a25]/90 backdrop-blur-xl border border-zinc-800 py-6 rounded-3xl shadow-2xl shrink-0 h-[calc(100vh-8rem)] md:h-[85vh] sticky top-24 md:top-4 z-40 overflow-visible">
                <div className="mb-2 flex flex-col items-center">
                    <div className="p-2 rounded-full bg-amber-500/10 text-amber-500 mb-2">
                        <Sparkles size={20} />
                    </div>
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest rotate-180 md:rotate-0 writing-mode-vertical md:writing-mode-horizontal">Inventario</span>
                </div>

                <div className="flex flex-col gap-4 w-full px-2 overflow-visible no-scrollbar items-center pb-4">
                    <button
                        onClick={() => setIsAddHabitOpen(true)}
                        className="w-12 h-12 md:w-14 md:h-14 rounded-2xl border-2 border-dashed border-zinc-700 hover:border-amber-500 hover:bg-amber-500/10 flex items-center justify-center transition-all shrink-0 text-zinc-500 hover:text-amber-500"
                        title="Añadir nuevo hábito"
                    >
                        <Plus size={24} />
                    </button>

                    {habits.map(habit => (
                        <DraggableHabitInventoryItem key={habit.id} habit={habit} />
                    ))}
                </div>
            </div>

            {/* 2. Timeline Grid (Main Stage) */}
            <div className="flex-1 bg-[#13151b] border border-zinc-800 rounded-[2rem] shadow-2xl relative flex flex-col overflow-hidden">
                {/* Header Date */}
                <div className="px-8 py-6 border-b border-zinc-800 flex justify-between items-center bg-[#181a25] shrink-0 z-20">
                    <div className="flex items-center gap-4">
                        {/* Flecha izquierda */}
                        <button
                            onClick={goToPreviousDay}
                            className="p-2 rounded-lg bg-zinc-800/50 text-zinc-400 hover:text-white hover:bg-zinc-700 transition-all"
                            title="Día anterior"
                        >
                            <ChevronLeft size={20} />
                        </button>

                        <div>
                            <h2 className="text-4xl font-black text-white tracking-tighter capitalize">
                                {selectedDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })}
                            </h2>
                            <div className="flex items-center gap-3 mt-1">
                                {/* Badge contextual */}
                                {isToday() ? (
                                    <span className="text-teal-400 font-bold bg-teal-400/10 px-2 py-0.5 rounded text-sm">
                                        Hoy
                                    </span>
                                ) : (
                                    <span className="text-zinc-400 font-medium bg-zinc-800/50 px-2 py-0.5 rounded text-sm">
                                        {getDayLabel(selectedDate)}
                                    </span>
                                )}

                                {/* Contador de progreso para días pasados */}
                                {!isToday() ? (
                                    <span className="text-zinc-500 font-medium text-sm">
                                        {getCompletedCount()} completados
                                    </span>
                                ) : (
                                    <span className="text-zinc-500 font-medium text-sm">
                                        {(config.endHour - config.startHour + 1)} horas activas
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Flecha derecha — siempre visible para permitir navegación futura */}
                        <button
                            onClick={goToNextDay}
                            className="p-2 rounded-lg bg-zinc-800/50 text-zinc-400 hover:text-white hover:bg-zinc-700 transition-all"
                            title="Día siguiente"
                        >
                            <ChevronRight size={20} />
                        </button>
                    </div>

                    {/* Settings Button */}
                    <button
                        onClick={() => setIsConfigOpen(true)}
                        className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 transition-colors"
                        title="Configurar Horario"
                    >
                        <Settings size={20} />
                    </button>
                </div>

                {/* FINANCIAL RISK HEADER SUMMARY */}
                {/* FINANCIAL RISK HEADER SUMMARY */}
                {isConfigActive && confirmedDepositEth > 0 && weeklyConfig?.status !== 'SETTLED' && (
                    <div className="w-full bg-blue-500/5 border-b border-blue-500/10 px-8 py-2 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs text-blue-300">
                            <ShieldCheck size={12} />
                            <span>
                                <b>Modo {weeklyConfig?.mode || 'HARD'}:</b> Contrato activo protegiendo <b>{protectedHabitIds.length}</b> hábitos
                                {riskPerBlockUsd > 0 && <span className="ml-1 opacity-80">(Bloques en juego: <span className="text-white font-mono">${riskPerBlockUsd.toFixed(2)}</span> /c/u)</span>}
                            </span>
                        </div>
                        <div className="text-[10px] text-zinc-500 flex items-center gap-2">
                            <span>Pool del Contrato:</span>
                            <span className="text-blue-300 font-bold">{confirmedDepositEth.toFixed(4)} ETH <span className="text-zinc-500 hidden md:inline-block font-normal">(${(confirmedDepositEth * ethPrice).toFixed(2)})</span></span>
                        </div>
                    </div>
                )}

                {/* FINANCIAL RISK HEADER SUMMARY (SETTLED) */}
                {isConfigActive && weeklyConfig?.status === 'SETTLED' && (
                    <div className={cn(
                        "w-full px-8 py-2 flex items-center justify-between border-b",
                        parseFloat(weeklyConfig.amount_returned || '0') >= confirmedDepositEth
                            ? "bg-emerald-500/5 border-emerald-500/10"
                            : "bg-red-500/5 border-red-500/10"
                    )}>
                        <div className={cn(
                            "flex items-center gap-2 text-xs",
                            parseFloat(weeklyConfig.amount_returned || '0') >= confirmedDepositEth ? "text-emerald-400" : "text-red-400"
                        )}>
                            {parseFloat(weeklyConfig.amount_returned || '0') >= confirmedDepositEth ? <ShieldCheck size={12} /> : <AlertCircle size={12} />}
                            <span>
                                <b>Contrato {weeklyConfig?.mode || 'HARD'} Finalizado:</b>
                                {parseFloat(weeklyConfig.amount_returned || '0') >= confirmedDepositEth
                                    ? " ¡Reto súperado! Fondos recuperados con éxito."
                                    : " Reto no superado. Hubo quema parcial de fondos."}
                            </span>
                        </div>
                        <div className="text-[10px] text-zinc-500 flex items-center gap-4">
                            <span>Depositado: <span className="text-white font-bold">{confirmedDepositEth.toFixed(4)} ETH</span></span>
                            <span>Devuelto: <span className={cn(
                                "font-bold",
                                parseFloat(weeklyConfig.amount_returned || '0') >= confirmedDepositEth ? "text-emerald-400" : "text-red-400"
                            )}>
                                {parseFloat(weeklyConfig.amount_returned || '0').toFixed(4)} ETH
                            </span></span>
                        </div>
                    </div>
                )}

                {/* Scrollable Timeline */}
                <div className="relative overflow-x-hidden p-0">
                    {HOURS.map(hour => {
                        return (
                            <DroppableHourRow
                                key={hour}
                                hour={hour}
                                isActive={false}
                                className={cn(
                                    "hover:bg-white/[0.01]",
                                    blocks.some(b => b.startHour === hour && b.id === draggingBlockId) ? "z-50" : "z-0"
                                )}
                            >
                                {/* Time Label */}
                                <div className="w-32 py-4 pr-8 text-right border-r border-zinc-800/40 shrink-0 sticky left-0 bg-[#13151b]/95 z-20 backdrop-blur-sm">
                                    <span className="text-2xl font-bold text-zinc-500 font-mono leading-none tracking-tighter block">{hour}:00</span>
                                </div>

                                {/* Drop Zone Area */}
                                <div className="flex-1 relative ">


                                    {/* Render Blocks with Horizontal Layout Logic */}
                                    {(() => {
                                        const hourBlocks = blocks.filter(b => b.startHour === hour);

                                        // "Uno al lado del otro" inside the calendar row
                                        return hourBlocks.map((block) => {
                                            const habit = getHabitById(block.habitId);
                                            if (!habit) return null;

                                            // Check if this habit is protected by current active contract
                                            const isProtected = contractStatus.isActive &&
                                                contractStatus.coveredHabitIds.includes(habit.id);

                                            // HORIZONTAL TIME AXIS LOGIC
                                            const widthPercent = (block.durationMin / 60) * 100;
                                            const leftPercent = (block.startMin / 60) * 100;

                                            return (
                                                <DraggableTimeBlock
                                                    key={block.id}
                                                    block={block}
                                                    style={{
                                                        width: `${widthPercent}%`,
                                                        left: `${leftPercent}%`,
                                                        top: 0,
                                                        height: "calc(100% - 4px)",
                                                    }}
                                                    className={cn(
                                                        habit.color,
                                                        habit.shadow,
                                                        "hover:brightness-110",
                                                        block.completed && "opacity-60 saturate-50 border-emerald-500/50 bg-emerald-900/10",
                                                        block.failed && !block.completed && "opacity-70 saturate-50 border-red-500/50 bg-red-900/20"
                                                    )}
                                                >
                                                    <div className="flex flex-col md:flex-row items-start gap-2 overflow-hidden w-full h-full p-2 relative">
                                                        {/* --- Visual Backgrounds (Graphs/Patterns) --- */}
                                                        <div className="absolute inset-0 z-0 opacity-10 pointer-events-none">
                                                            {/* Tech Pattern */}
                                                            <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                                                                <pattern id={`grid-${block.id}`} width="10" height="10" patternUnits="userSpaceOnUse">
                                                                    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="currentColor" strokeWidth="0.5" />
                                                                </pattern>
                                                                <rect width="100%" height="100%" fill={`url(#grid-${block.id})`} />

                                                                {/* Mini Sparkline at bottom */}
                                                                <path
                                                                    d={`M0 ${50 + Math.random() * 20} Q ${20 + Math.random() * 10} ${20 + Math.random() * 20}, ${40 + Math.random() * 10} ${50 + Math.random() * 20} T 100 50`}
                                                                    fill="none"
                                                                    stroke="currentColor"
                                                                    strokeWidth="2"
                                                                    className="text-white opacity-20"
                                                                    vectorEffect="non-scaling-stroke"
                                                                />
                                                            </svg>
                                                        </div>

                                                        {/* --- Contract Identifier removed to avoid confusion --- */}

                                                        <div className={cn("w-6 h-6 md:w-8 md:h-8 rounded-md flex items-center justify-center text-sm md:text-lg shadow-inner bg-black/20 shrink-0 relative z-10", habit.color.split(' ')[0])}>
                                                            {block.completed ? <CheckCircle size={14} className="text-emerald-400" /> : block.failed ? <XCircle size={14} className="text-red-400" /> : habit.emoji}
                                                        </div>
                                                        <div className="min-w-0 flex-1 leading-none z-10">
                                                            <h4 className={cn("font-bold text-white truncate text-xs md:text-sm", block.completed && "line-through text-zinc-400", block.failed && !block.completed && "line-through text-red-400")}>{habit.title}</h4>
                                                            {block.durationMin > 0 && (
                                                                <div className="flex flex-col items-start leading-none gap-0.5">
                                                                    <span className="text-[9px] font-mono text-zinc-500 opacity-70">
                                                                        {block.durationMin}m
                                                                    </span>
                                                                    {/* Contract badge: shows only when habit is under ACTIVE contract */}
                                                                    {isProtected && contractStatus.txHash ? (
                                                                        <a
                                                                            href={`https://sepolia.basescan.org/tx/${contractStatus.txHash}`}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            onClick={(e) => e.stopPropagation()}
                                                                            className="flex items-center gap-0.5 text-[8px] text-amber-300 bg-amber-500/10 px-1 rounded hover:bg-amber-500/20 transition-colors border border-amber-500/20"
                                                                            title={`${contractStatus.mode} contract — ${contractStatus.depositPerHabitEth} ETH locked per habit`}
                                                                        >
                                                                            <Lock size={7} />
                                                                            {contractStatus.depositPerHabitEth} ETH
                                                                            <ExternalLink size={7} />
                                                                        </a>
                                                                    ) : (
                                                                        <span className="text-[8px] font-mono text-zinc-800 opacity-50">
                                                                            #{block.id.slice(-4)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* --- RISK BADGE --- */}
                                                        {/* --- RISK BADGE --- */}
                                                        {isProtected && riskPerBlockUsd > 0 && weeklyConfig?.status !== 'SETTLED' && (
                                                            <div
                                                                title={block.completed ? "Ganado" : `Si fallas, pierdes el pool. Riesgo aprox por bloque: $${riskPerBlockUsd.toFixed(2)}`}
                                                                className={cn(
                                                                    "absolute bottom-1 right-1 px-2 py-1 rounded-md text-[10px] font-bold flex items-center gap-1 shadow-sm backdrop-blur-sm transition-all hover:scale-110 cursor-help z-20",
                                                                    block.completed
                                                                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                                                        : "bg-red-500/40 text-white border border-red-500/50 animate-pulse"
                                                                )}>
                                                                {block.completed ? <ShieldCheck size={10} /> : <Flame size={10} />}
                                                                ${riskPerBlockUsd.toFixed(2)}
                                                            </div>
                                                        )}
                                                        {isProtected && riskPerBlockUsd > 0 && weeklyConfig?.status === 'SETTLED' && (
                                                            <div
                                                                title="Contrato finalizado"
                                                                className={cn(
                                                                    "absolute bottom-1 right-1 px-2 py-1 rounded-md text-[10px] font-bold flex items-center gap-1 shadow-sm backdrop-blur-sm transition-all hover:scale-110 cursor-help z-20",
                                                                    parseFloat(weeklyConfig.amount_returned || '0') >= parseFloat(weeklyConfig.deposit_amount || '0')
                                                                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/50"
                                                                        : "bg-red-500/20 text-red-400 border border-red-500/50"
                                                                )}>
                                                                {parseFloat(weeklyConfig.amount_returned || '0') >= parseFloat(weeklyConfig.deposit_amount || '0')
                                                                    ? <><ShieldCheck size={10} /> WIN</>
                                                                    : <><AlertCircle size={10} /> LOSS</>}
                                                            </div>
                                                        )}
                                                        {/* ------------------ */}
                                                    </div>

                                                    {/* Resize / Delete Controls - Internal overlay */}
                                                    <div className="absolute top-1 right-1 flex flex-col gap-1 opacity-0 group-hover/block:opacity-100 transition-opacity bg-black/60 p-0.5 rounded backdrop-blur-sm z-50">
                                                        {!block.completed && (
                                                            <button onClick={(e) => { e.stopPropagation(); handleComplete(block.id); }} className="p-0.5 hover:text-emerald-400 text-zinc-300" title="Marcar como completado"><CheckCircle size={10} /></button>
                                                        )}
                                                        <button onClick={(e) => { e.stopPropagation(); removeBlock(block.id); }} className="p-0.5 hover:text-red-500 text-zinc-300"><Trash2 size={10} /></button>
                                                        <div className="flex flex-col gap-0.5">
                                                            <button onClick={(e) => { e.stopPropagation(); updateBlockDuration(block.id, -15); }} className="w-3 h-3 bg-zinc-700 text-[8px] hover:bg-zinc-600 rounded flex items-center justify-center text-white">-</button>
                                                            <button onClick={(e) => { e.stopPropagation(); updateBlockDuration(block.id, 15); }} className="w-3 h-3 bg-zinc-700 text-[8px] hover:bg-zinc-600 rounded flex items-center justify-center text-white">+</button>
                                                        </div>
                                                        <button onClick={(e) => { e.stopPropagation(); handleOpenDurationModal(block); }} className="p-0.5 hover:text-blue-400 text-zinc-300" title="Personalizar tiempo"><Clock size={10} /></button>
                                                    </div>
                                                </DraggableTimeBlock>
                                            );
                                        });
                                    })()}
                                </div>
                            </DroppableHourRow>
                        )
                    })}
                </div>
            </div>

        </div>

        <DragOverlay>
            {activeHabit && activeDragType === "inventory" && (
                <DragOverlayContent type="inventory" habit={activeHabit} />
            )}
            {activeHabit && activeDragType === "block" && (
                <DragOverlayContent type="block" habit={activeHabit} durationMin={activeBlock?.durationMin} />
            )}
        </DragOverlay>
        </DndContext>
    );
}
