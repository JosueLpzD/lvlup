"use client";

import { cn } from "@/lib/utils";

interface Habit {
  id: string;
  emoji: string;
  color: string;
  shadow: string;
  title: string;
}

interface DragOverlayContentProps {
  type: "inventory" | "block";
  habit?: Habit;
  durationMin?: number;
}

export function DragOverlayContent({ type, habit, durationMin }: DragOverlayContentProps) {
  if (!habit) return null;

  if (type === "inventory") {
    return (
      <div
        className={cn(
          "w-14 h-14 rounded-2xl border flex items-center justify-center shadow-2xl cursor-grabbing scale-110 ring-2 ring-white/20",
          habit.color.replace("text-", "").split(" ")[0],
          habit.color.split(" ").find((c) => c.startsWith("border-")),
          habit.shadow
        )}
      >
        <span className="text-3xl filter drop-shadow-md">{habit.emoji}</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border px-3 py-2 flex items-center gap-2 shadow-2xl cursor-grabbing scale-105 ring-2 ring-white/20 min-w-[120px]",
        habit.color,
        habit.shadow
      )}
    >
      <span className="text-xl">{habit.emoji}</span>
      <div className="flex flex-col">
        <span className="text-xs font-bold text-white truncate">{habit.title}</span>
        {durationMin && (
          <span className="text-[9px] font-mono text-zinc-400">{durationMin}m</span>
        )}
      </div>
    </div>
  );
}
