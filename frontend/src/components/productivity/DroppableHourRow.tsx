"use client";

import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";

interface DroppableHourRowProps {
  hour: number;
  isActive: boolean;
  children: React.ReactNode;
  className?: string;
}

export function DroppableHourRow({ hour, children, className }: DroppableHourRowProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `hour-${hour}`,
    data: { hour },
  });

  return (
    <div
      ref={setNodeRef}
      data-hour={hour}
      className={cn(
        "group flex relative h-[160px] border-b border-zinc-800/40 transition-colors",
        isOver && "bg-white/[0.03]",
        className
      )}
    >
      {children}

      {/* Indicador visual de drop zone activo */}
      {isOver && (
        <div className="absolute inset-0 border-2 border-violet-500/40 rounded-sm pointer-events-none z-30" />
      )}
    </div>
  );
}
