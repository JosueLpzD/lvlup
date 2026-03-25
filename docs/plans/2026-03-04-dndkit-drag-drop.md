# @dnd-kit Drag & Drop — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Reemplazar el drag & drop de framer-motion en el TimeBlockPlanner por @dnd-kit para lograr animaciones fluidas y soporte nativo en touch, tablet y dispositivos futuros.

**Architecture:** Se instala `@dnd-kit/core` y `@dnd-kit/utilities`. Se envuelve el TimeBlockPlanner con `DndContext`. Los hábitos del inventario y los bloques del timeline se convierten en `Draggable`s, las filas de horas se convierten en `Droppable`s. Se usa `DragOverlay` para el elemento "fantasma" que sigue al cursor suavemente. La lógica de negocio (`addBlock`, `moveBlock`, `blocks` state) **no se modifica**.

**Tech Stack:** @dnd-kit/core, @dnd-kit/utilities, framer-motion (se mantiene para animaciones no-drag), React 19, TypeScript strict.

---

## Task 1: Instalar dependencias

**Files:**
- Modify: `frontend/package.json`

**Step 1: Instalar @dnd-kit**

```bash
cd frontend
npm install @dnd-kit/core @dnd-kit/utilities
```

**Step 2: Verificar instalación**

```bash
node -e "require('@dnd-kit/core'); console.log('OK')"
```
Expected: `OK`

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "feat: install @dnd-kit/core and @dnd-kit/utilities"
```

---

## Task 2: Crear hook `useDndTimeBlock` — lógica de drop centralizada

Este hook encapsula toda la lógica de `onDragEnd` para calcular hora y minuto del drop.

**Files:**
- Create: `frontend/src/hooks/useDndTimeBlock.ts`

**Step 1: Crear el hook**

```typescript
// frontend/src/hooks/useDndTimeBlock.ts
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
```

**Step 2: Verificar que TypeScript no tiene errores**

```bash
cd frontend && npx tsc --noEmit 2>&1 | head -20
```
Expected: sin errores relativos al nuevo archivo.

**Step 3: Commit**

```bash
git add src/hooks/useDndTimeBlock.ts
git commit -m "feat: add parseDrop helper for dnd-kit drop events"
```

---

## Task 3: Crear componente `DroppableHourRow`

Reemplaza el `<div data-hour={hour}>` existente por un componente que registra la fila como zona de drop en @dnd-kit.

**Files:**
- Create: `frontend/src/components/productivity/DroppableHourRow.tsx`

**Step 1: Crear el componente**

```tsx
// frontend/src/components/productivity/DroppableHourRow.tsx
"use client";

import { useDroppable } from "@dnd-kit/core";
import { useRef } from "react";
import { cn } from "@/lib/utils";

interface DroppableHourRowProps {
  hour: number;
  isActive: boolean;       // true cuando un bloque está siendo arrastrado sobre esta fila
  children: React.ReactNode;
  className?: string;
}

export function DroppableHourRow({ hour, isActive, children, className }: DroppableHourRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);

  // Registrar esta fila como zona de drop con id "hour-{n}"
  const { setNodeRef, isOver } = useDroppable({
    id: `hour-${hour}`,
    data: { hour },
  });

  // Combinar refs (useDroppable necesita su propio ref)
  const setRefs = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    (rowRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
  };

  return (
    <div
      ref={setRefs}
      data-hour={hour}
      className={cn(
        "group flex relative h-[160px] border-b border-zinc-800/40 transition-colors",
        isOver && "bg-white/[0.03] border-b border-violet-500/30",
        className
      )}
    >
      {children}

      {/* Indicador visual de drop zone activo */}
      {isOver && (
        <div className="absolute inset-0 border-2 border-violet-500/40 rounded-sm pointer-events-none z-30 transition-all" />
      )}
    </div>
  );
}
```

**Step 2: Verificar tipos**

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep DroppableHourRow
```
Expected: sin errores.

**Step 3: Commit**

```bash
git add src/components/productivity/DroppableHourRow.tsx
git commit -m "feat: add DroppableHourRow component with dnd-kit"
```

---

## Task 4: Crear componente `DraggableHabitInventoryItem`

Reemplaza el `motion.div` con `drag` del inventario lateral.

**Files:**
- Create: `frontend/src/components/productivity/DraggableHabitInventoryItem.tsx`

**Step 1: Crear el componente**

```tsx
// frontend/src/components/productivity/DraggableHabitInventoryItem.tsx
"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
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
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `inventory-${habit.id}`,
    data: {
      type: "inventory",
      habitId: habit.id,
    },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    // Cuando se arrastra, ocultamos el origen para que solo se vea el DragOverlay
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
```

**Step 2: Verificar tipos**

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep DraggableHabitInventory
```
Expected: sin errores.

**Step 3: Commit**

```bash
git add src/components/productivity/DraggableHabitInventoryItem.tsx
git commit -m "feat: add DraggableHabitInventoryItem with dnd-kit"
```

---

## Task 5: Crear componente `DraggableTimeBlock`

Reemplaza el `motion.div` con `drag` de los bloques en el timeline.

**Files:**
- Create: `frontend/src/components/productivity/DraggableTimeBlock.tsx`

**Step 1: Crear el componente**

```tsx
// frontend/src/components/productivity/DraggableTimeBlock.tsx
"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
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
  style: React.CSSProperties;      // posición absoluta calculada por el planner
  className?: string;
  children: React.ReactNode;
}

export function DraggableTimeBlock({ block, style, className, children }: DraggableTimeBlockProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `block-${block.id}`,
    data: {
      type: "block",
      blockId: block.id,
    },
  });

  const combinedStyle: React.CSSProperties = {
    ...style,
    transform: CSS.Translate.toString(transform),
    // Ocultar origen mientras se arrastra (el DragOverlay muestra el ghost)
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
      className={cn("absolute rounded-xl border pl-2 pr-1 flex items-center overflow-hidden group/block", className)}
    >
      {children}
    </div>
  );
}
```

**Step 2: Verificar tipos**

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep DraggableTimeBlock
```
Expected: sin errores.

**Step 3: Commit**

```bash
git add src/components/productivity/DraggableTimeBlock.tsx
git commit -m "feat: add DraggableTimeBlock with dnd-kit"
```

---

## Task 6: Crear `DragOverlayContent` — el "fantasma" visual

El `DragOverlay` de @dnd-kit renderiza un elemento que sigue al cursor perfectamente mientras se arrastra, sin jank.

**Files:**
- Create: `frontend/src/components/productivity/DragOverlayContent.tsx`

**Step 1: Crear el componente**

```tsx
// frontend/src/components/productivity/DragOverlayContent.tsx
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

  // type === "block"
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
```

**Step 2: Commit**

```bash
git add src/components/productivity/DragOverlayContent.tsx
git commit -m "feat: add DragOverlay ghost component for smooth drag visual"
```

---

## Task 7: Integrar @dnd-kit en TimeBlockPlanner

Este es el paso principal. Se modifican los imports, se añade `DndContext` + `DragOverlay`, y se reemplazan los `motion.div drag` por los nuevos componentes.

**Files:**
- Modify: `frontend/src/components/productivity/TimeBlockPlanner.tsx`

**Step 1: Reemplazar imports de drag en la parte superior del archivo**

Localizar las líneas de imports actuales y añadir @dnd-kit:

```typescript
// AÑADIR estos imports junto a los existentes:
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  defaultDropAnimationSideEffects,
} from "@dnd-kit/core";
import { DraggableHabitInventoryItem } from "./DraggableHabitInventoryItem";
import { DraggableTimeBlock } from "./DraggableTimeBlock";
import { DroppableHourRow } from "./DroppableHourRow";
import { DragOverlayContent } from "./DragOverlayContent";
import { parseDrop } from "@/hooks/useDndTimeBlock";
```

**Step 2: Añadir estado de drag activo y sensores**

Dentro de la función `TimeBlockPlanner()`, DESPUÉS de `const [draggingBlockId, setDraggingBlockId]`:

```typescript
// Estado del elemento actualmente siendo arrastrado (para DragOverlay)
const [activeId, setActiveId] = useState<string | null>(null);
const [activeDragType, setActiveDragType] = useState<"inventory" | "block" | null>(null);

// Sensores: PointerSensor (mouse + touch + stylus) con delay para evitar
// conflictos con tap/scroll en móvil. TouchSensor como fallback.
const sensors = useSensors(
  useSensor(PointerSensor, {
    activationConstraint: {
      distance: 8, // Mínimo 8px de movimiento para activar el drag
    },
  }),
  useSensor(TouchSensor, {
    activationConstraint: {
      delay: 200,      // 200ms hold para activar en touch
      tolerance: 8,    // 8px de tolerancia de movimiento
    },
  })
);
```

**Step 3: Añadir handlers de DndContext**

Añadir estas funciones dentro de `TimeBlockPlanner()`, antes del `return`:

```typescript
const handleDragStart = (event: DragStartEvent) => {
  const { active } = event;
  setActiveId(String(active.id));
  const type = active.data.current?.type as "inventory" | "block";
  setActiveDragType(type);
  if (type === "block") {
    setDraggingBlockId(active.data.current?.blockId ?? null);
  }
};

const handleDragEnd = (event: DragEndEvent) => {
  setActiveId(null);
  setActiveDragType(null);
  setDraggingBlockId(null);

  const result = parseDrop(event);
  if (!result) return;

  const { hour, minute } = result;
  const type = event.active.data.current?.type as "inventory" | "block";

  if (type === "inventory") {
    const habitId = event.active.data.current?.habitId as string;
    addBlock(habitId, hour, minute);
  } else if (type === "block") {
    const blockId = event.active.data.current?.blockId as string;
    moveBlock(blockId, hour, minute);
  }
};
```

**Step 4: Envolver el JSX raíz con DndContext**

Localizar el `return (` y el `<div ... ref={constraintsRef} data-component="TimeBlockPlanner">`. Envolver con DndContext y añadir el DragOverlay al final, antes del cierre de DndContext:

```tsx
return (
  <DndContext
    sensors={sensors}
    onDragStart={handleDragStart}
    onDragEnd={handleDragEnd}
  >
    <div className="flex flex-row gap-6 p-2" data-component="TimeBlockPlanner">
      {/* ... todo el JSX existente sin cambios ... */}
    </div>

    {/* Ghost visual que sigue al cursor */}
    <DragOverlay
      dropAnimation={{
        sideEffects: defaultDropAnimationSideEffects({
          styles: { active: { opacity: "0.4" } },
        }),
      }}
    >
      {activeId && activeDragType && (() => {
        if (activeDragType === "inventory") {
          const habitId = activeId.replace("inventory-", "");
          const habit = habits.find(h => h.id === habitId);
          return <DragOverlayContent type="inventory" habit={habit} />;
        }
        if (activeDragType === "block") {
          const blockId = activeId.replace("block-", "");
          const block = blocks.find(b => b.id === blockId);
          const habit = habits.find(h => h.id === block?.habitId);
          return <DragOverlayContent type="block" habit={habit} durationMin={block?.durationMin} />;
        }
        return null;
      })()}
    </DragOverlay>
  </DndContext>
);
```

**Step 5: Reemplazar `motion.div drag` del inventario por `DraggableHabitInventoryItem`**

Buscar el bloque `{habits.map(habit => (` dentro del inventario lateral y reemplazar el `motion.div` con drag por el nuevo componente:

```tsx
// ANTES (eliminar):
<motion.div
  key={habit.id}
  drag
  dragSnapToOrigin
  whileHover={{ scale: 1.1, zIndex: 50 }}
  whileDrag={{ scale: 1.2, zIndex: 100, cursor: "grabbing" }}
  dragConstraints={constraintsRef}
  onDragEnd={(event, info) => { ... }}
  className={cn(...)}
>
  <span ...>{habit.emoji}</span>
</motion.div>

// DESPUÉS (reemplazar por):
<DraggableHabitInventoryItem key={habit.id} habit={habit} />
```

**Step 6: Reemplazar `motion.div drag` de los bloques del timeline por `DraggableTimeBlock`**

Buscar el `motion.div` con `drag` dentro del `HOURS.map(...)` y reemplazar:

```tsx
// ANTES (eliminar):
<motion.div
  key={block.id}
  layout
  initial={{ opacity: 0, scale: 0.9 }}
  animate={{ opacity: 1, scale: 1, width: ..., left: ..., top: ..., height: ... }}
  drag
  dragSnapToOrigin
  dragConstraints={constraintsRef}
  dragMomentum={false}
  whileDrag={{ scale: 1.05, zIndex: 100, cursor: "grabbing" }}
  onDragStart={() => setDraggingBlockId(block.id)}
  onDragEnd={(event, info) => { ... }}
  className={cn("absolute rounded-xl border ...", ...)}
  style={{}}
>
  {/* contenido interno */}
</motion.div>

// DESPUÉS:
<DraggableTimeBlock
  key={block.id}
  block={block}
  style={{
    width: `${widthPercent}%`,
    left: `${leftPercent}%`,
    top: `${topPercent}%`,
    height: `calc(${heightPercent}% - 4px)`,
  }}
  className={cn(
    habit.color,
    (habit as any).shadow,
    "hover:brightness-110",
    block.completed && "opacity-60 saturate-50 border-emerald-500/50 bg-emerald-900/10",
    block.failed && !block.completed && "opacity-70 saturate-50 border-red-500/50 bg-red-900/20"
  )}
>
  {/* contenido interno sin cambios */}
</DraggableTimeBlock>
```

**Step 7: Reemplazar `<div data-hour>` por `DroppableHourRow`**

En `HOURS.map(hour => ...)`, localizar el `<div key={hour} data-hour={hour} className="...">` y reemplazarlo:

```tsx
// ANTES (eliminar):
<div
  key={hour}
  data-hour={hour}
  className={cn("group flex relative h-[160px] ...", ...)}
>

// DESPUÉS:
<DroppableHourRow
  key={hour}
  hour={hour}
  isActive={draggingBlockId !== null || activeDragType !== null}
>
```

Y cerrar con `</DroppableHourRow>` en lugar de `</div>`.

**Step 8: Eliminar `ref={constraintsRef}` del div raíz**

Ya no se necesita — @dnd-kit no usa `dragConstraints`. Eliminar la prop `ref={constraintsRef}` del div raíz del planner.

**Step 9: Verificar TypeScript y ESLint**

```bash
cd frontend && npx tsc --noEmit 2>&1 | head -30
npm run lint 2>&1 | head -30
```
Expected: sin errores de tipos. Pueden aparecer warnings de `any` en el código existente que se ignoran.

**Step 10: Probar en el navegador**

```bash
npm run dev
```

Verificar:
1. ✅ Arrastrar hábito del inventario → timeline (fluido, sin snap)
2. ✅ Soltar en fila de hora → bloque aparece en posición correcta
3. ✅ Arrastrar bloque existente → se mueve a nueva hora
4. ✅ El "ghost" visual sigue al cursor suavemente
5. ✅ La fila destino se ilumina al hacer hover durante el drag
6. ✅ Sin errores en consola

**Step 11: Commit**

```bash
git add src/components/productivity/TimeBlockPlanner.tsx
git commit -m "feat: integrate @dnd-kit into TimeBlockPlanner, replace framer-motion drag"
```

---

## Task 8: Limpiar código muerto

**Files:**
- Modify: `frontend/src/components/productivity/TimeBlockPlanner.tsx`

**Step 1: Eliminar el `constraintsRef`**

```typescript
// ELIMINAR esta línea (ya no se usa):
const constraintsRef = useRef(null);
```

**Step 2: Verificar que no queden referencias a constraintsRef**

```bash
grep -n "constraintsRef" frontend/src/components/productivity/TimeBlockPlanner.tsx
```
Expected: sin resultados.

**Step 3: Verificar que no queden props de framer drag**

```bash
grep -n "dragSnapToOrigin\|dragConstraints\|dragMomentum\|onDragStart\|onDragEnd" frontend/src/components/productivity/TimeBlockPlanner.tsx
```
Expected: sin resultados.

**Step 4: Commit final**

```bash
git add src/components/productivity/TimeBlockPlanner.tsx
git commit -m "refactor: remove legacy framer-motion drag dead code"
```

---

## Resultado Esperado

| Antes | Después |
|---|---|
| `dragSnapToOrigin` — elemento regresa al origen con animación rara | El origen se vuelve semitransparente, el ghost sigue al cursor |
| Sin feedback visual durante el drag | Fila destino se ilumina con borde violeta |
| Comportamiento inconsistente en touch | PointerSensor + TouchSensor unificados |
| Constrained a un `ref` de la pantalla | Drag libre dentro del viewport |
| Jank al soltar (snap + rerender) | Drop suave con `dropAnimation` de @dnd-kit |
