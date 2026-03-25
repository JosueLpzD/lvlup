"use client";

import { useDraggable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";

interface Habit {
  id: string;
  emoji: string;
  color: string;
  shadow: string;
  title: string;
}

interface DraggableHabitInventoryItemProps {
  habit: Habit;
}

export function DraggableHabitInventoryItem({ habit }: DraggableHabitInventoryItemProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `inventory-${habit.id}`,
    data: {
      type: "inventory",
      habitId: habit.id,
    },
  });

  const style: React.CSSProperties = {
    // No aplicar transform: el DragOverlay maneja el movimiento visual.
    opacity: isDragging ? 0.3 : 1,
    transition: isDragging ? "none" : "opacity 0.2s ease",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        "relative w-12 h-12 md:w-14 md:h-14 rounded-2xl border flex items-center justify-center cursor-grab active:cursor-grabbing transition-all shrink-0 select-none",
        habit.color.replace("text-", "").split(" ")[0],
        habit.color.split(" ").find((c) => c.startsWith("border-")),
        habit.shadow,
        "hover:scale-110 hover:brightness-110"
      )}
      title={habit.title}
    >
      <span className="text-2xl md:text-3xl filter drop-shadow-md pointer-events-none">
        {habit.emoji}
      </span>
    </div>
  );
}
