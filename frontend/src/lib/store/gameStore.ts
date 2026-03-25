import { create } from 'zustand';
import { GameState, Habit, UserStats, User, LEVEL_THRESHOLDS } from '../gamification/types';

interface GameActions {
    walletAddress: string | null;
    setWalletAddress: (address: string) => void;
    fetchUser: (address: string) => Promise<void>;
    syncState: () => Promise<void>;
    addXP: (amount: number, attribute: keyof UserStats['attributes']) => void;
    completeHabit: (habitId: string) => void;
    addHabit: (habit: Omit<Habit, 'id' | 'completedDates' | 'streak'>) => void;
    buyReward: (rewardId: string) => void;
    resetProgress: () => void;
}

const INITIAL_STATE: GameState = {
    user: {
        name: 'Jugador',
        stats: {
            level: 1,
            totalXP: 0,
            gold: 0,
            attributes: {
                strength: 0,
                intellect: 0,
                spirit: 0,
                vitality: 0,
            },
        },
    },
    habits: [
        {
            id: '1',
            title: 'Lectura Profunda',
            attribute: 'intellect',
            difficulty: 'medium',
            xpValue: 50,
            completedDates: [],
            streak: 0,
            isDaily: true
        },
        {
            id: '2',
            title: 'Entrenamiento Pesado',
            attribute: 'strength',
            difficulty: 'hard',
            xpValue: 100,
            completedDates: [],
            streak: 0,
            isDaily: true
        }
    ],
    rewards: [],
    history: [],
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const useGameStore = create<GameState & GameActions>()((set, get) => ({
    ...INITIAL_STATE,
    walletAddress: null,

    setWalletAddress: (address) => set({ walletAddress: address }),

    fetchUser: async (address) => {
        try {
            const response = await fetch(`${API_BASE_URL}/users/${address}`);
            if (response.ok) {
                const data = await response.json();
                set({
                    user: data.user,
                    // ✅ FIX: No fallback a INITIAL_STATE - si el usuario tiene 0 hábitos, respetamos eso
                    habits: data.habits || [],
                    rewards: data.rewards || [],
                    history: data.history || [],
                    walletAddress: address
                });
            }
        } catch (error) {
            console.error('Failed to fetch user profile:', error);
        }
    },

    syncState: async () => {
        const state = get();
        const { walletAddress, user, habits, rewards, history } = state;
        // ✅ FIX: Leemos directamente del estado actual en el momento de la llamada
        if (!walletAddress) {
            console.warn('[gameStore] syncState called without walletAddress, skipping.');
            return;
        }

        try {
            const res = await fetch(`${API_BASE_URL}/users/${walletAddress}/state`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user, habits, rewards, history })
            });
            if (!res.ok) {
                console.error('[gameStore] syncState failed:', res.status, await res.text());
            }
        } catch (error) {
            console.error('Failed to sync game state:', error);
        }
    },

    addXP: (amount, attribute) => {
        set((state) => {
            const newTotalXP = state.user.stats.totalXP + amount;
            const newAttributeXP = state.user.stats.attributes[attribute] + amount;

            // Check for level up
            let newLevel = state.user.stats.level;
            for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
                if (newTotalXP >= LEVEL_THRESHOLDS[i].minXP) {
                    newLevel = LEVEL_THRESHOLDS[i].level;
                    break;
                }
            }

            return {
                user: {
                    ...state.user,
                    stats: {
                        ...state.user.stats,
                        totalXP: newTotalXP,
                        level: newLevel,
                        gold: state.user.stats.gold + Math.floor(amount * 0.5), // 1 XP = 0.5 Gold
                        attributes: {
                            ...state.user.stats.attributes,
                            [attribute]: newAttributeXP
                        }
                    },
                },
            };
        });
        get().syncState();
    },

    completeHabit: (habitId) => {
        const today = new Date().toISOString().split('T')[0];
        const state = get();
        const habit = state.habits.find((h) => h.id === habitId);

        if (!habit) return;
        if (habit.completedDates.includes(today)) return; // Already completed today

        // Update Habit Streak
        set((state) => ({
            habits: state.habits.map((h) => {
                if (h.id === habitId) {
                    return {
                        ...h,
                        completedDates: [...h.completedDates, today],
                        streak: h.streak + 1
                    }
                }
                return h;
            })
        }));

        // Add XP (which will trigger syncState)
        get().addXP(habit.xpValue, habit.attribute);
    },

    addHabit: (habitData) => {
        const newHabit: Habit = {
            ...habitData,
            id: crypto.randomUUID(),
            completedDates: [],
            streak: 0
        };
        // ✅ FIX: set() es sync. Después de set(), get() leerá el estado actualizado con el hábito nuevo.
        // syncState() luego llamará get() internamente y tendrá todos los hábitos correctos.
        set(state => ({ habits: [...state.habits, newHabit] }));
        get().syncState();
    },

    buyReward: (rewardId) => {
        // TODO: Implement shop logic
    },

    resetProgress: () => {
        set({ ...INITIAL_STATE, walletAddress: get().walletAddress });
        get().syncState();
    }
}));
