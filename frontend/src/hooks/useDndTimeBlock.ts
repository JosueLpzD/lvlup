import { DragEndEvent } from "@dnd-kit/core";

export interface DropResult {
  hour: number;
  minute: number;
}

/**
 * Parsea el resultado de un DragEndEvent de @dnd-kit.
 * Retorna null si el drop fue fuera de una zona válida.
 *
 * Los Droppable de horas usan id = "hour-{h}" y guardan la hora
 * en data.current.hour. El minuto se calcula desde over.data.current.minute
 * que es pasado por el Droppable con la posición relativa del puntero.
 */
export function parseDrop(event: DragEndEvent): DropResult | null {
  const { over } = event;
  if (!over) return null;

  const hour = over.data.current?.hour as number | undefined;
  const minute = over.data.current?.minute as number | undefined;

  if (hour === undefined) return null;

  return { hour, minute: minute ?? 0 };
}
