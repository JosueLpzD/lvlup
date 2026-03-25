"use client";

import { useDraggable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";

interface TimeBlock {
  id: string;
  startHour: number;
  startMin: number;
  durationMin: number;
  habitId: string;
  completed?: boolean;
  failed?: boolean;
}

interface DraggableTimeBlockProps {
  block: TimeBlock;
  style: React.CSSProperties;
  className?: string;
  children: React.ReactNode;
}

export function DraggableTimeBlock({ block, style, className, children }: DraggableTimeBlockProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `block-${block.id}`,
    data: {
      type: "block",
      blockId: block.id,
    },
  });

  const combinedStyle: React.CSSProperties = {
    ...style,
    // No aplicar transform al original: el DragOverlay es el que flota.
    // Si se aplica aquí + en el overlay, el bloque ancho se arrastra por toda la pantalla.
    opacity: isDragging ? 0.2 : 1,
    zIndex: isDragging ? 0 : 10,
    cursor: isDragging ? "grabbing" : "grab",
    transition: isDragging ? "none" : "opacity 0.15s ease",
  };

  return (
    <div
      ref={setNodeRef}
      style={combinedStyle}
      {...listeners}
      {...attributes}
      className={cn(
        "absolute rounded-xl border pl-2 pr-1 flex items-center overflow-hidden group/block",
        className
      )}
    >
      {children}
    </div>
  );
}
