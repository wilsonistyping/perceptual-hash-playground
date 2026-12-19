"use client";

import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";

type Paint = (x: number, y: number) => string | null;

interface PixelsProps {
  columns: number;
  rows: number;
  size: number;
  paint: Paint;
  label: string;
  /** Separates cells with hairlines. Off for pictures, on for answers. */
  ruled?: boolean;
  span?: number;
  selected?: number | null;
  onSelect?: (index: number) => void;
}

/** A small grid of colored cells, drawn on a canvas. */
export function Pixels({
  columns,
  rows,
  size,
  paint,
  label,
  ruled = false,
  span = 1,
  selected = null,
  onSelect,
}: PixelsProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const positions = columns - span + 1;

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const density = window.devicePixelRatio || 1;
    const side = Math.round(size * density);
    canvas.width = side;
    canvas.height = Math.round((side * rows) / columns);
    const gap = ruled ? Math.max(1, Math.round((size / columns) * density * 0.08)) : 0;
    const edge = (i: number) => Math.round((i * side) / columns);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const color = paint(x, y);
        if (!color) continue;
        context.fillStyle = color;
        const left = edge(x);
        const top = edge(y);
        context.fillRect(left, top, edge(x + 1) - left - gap, edge(y + 1) - top - gap);
      }
    }
    if (selected !== null) {
      const x = selected % positions;
      const y = Math.floor(selected / positions);
      context.strokeStyle = "#fbbf24";
      context.lineWidth = 2 * density;
      context.strokeRect(
        edge(x) + density,
        edge(y) + density,
        edge(x + span) - edge(x) - gap - 2 * density,
        edge(y + 1) - edge(y) - gap - 2 * density,
      );
    }
  }, [columns, rows, size, paint, ruled, selected, span, positions]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      {...(onSelect && selected !== null && gridEvents(columns, rows, span, selected, onSelect))}
      className={`shrink-0 rounded-[3px] ${onSelect ? "cursor-crosshair" : ""}`}
      style={{ width: size, height: (size * rows) / columns }}
    />
  );
}

/** A dHash selection starts at the left of two cells, including at the right edge. */
export function gridEvents(
  columns: number,
  rows: number,
  span: number,
  selected: number,
  onSelect: (index: number) => void,
) {
  const positions = columns - span + 1;
  function handlePointer(event: MouseEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - box.left) / box.width) * columns);
    const y = Math.floor(((event.clientY - box.top) / box.height) * rows);
    if (x >= 0 && x < columns && y >= 0 && y < rows) {
      onSelect(y * positions + Math.min(x, positions - 1));
    }
  }

  function handleKey(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -positions, ArrowDown: positions }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = selected + step;
    if (next >= 0 && next < positions * rows) onSelect(next);
  }

  return {
    tabIndex: 0,
    // A finger selects by tapping, so scrolling across a grid leaves the selection alone.
    onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => {
      if (event.pointerType === "mouse") handlePointer(event);
    },
    onClick: handlePointer,
    onKeyDown: handleKey,
  };
}

export const BIT_ON = "#e4e4e7";
export const BIT_OFF = "#3f3f46";
export const BIT_SAME = "#27272a";
export const BIT_FLIPPED = "#e24d8b";
