"use client";

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";

type Paint = (x: number, y: number) => string | null;

interface PixelsProps {
  columns: number;
  rows: number;
  size: number;
  paint: Paint;
  label: string;
  /** Separates cells with hairlines. Off for pictures, on for answers. */
  ruled?: boolean;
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
  selected = null,
  onSelect,
}: PixelsProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const density = window.devicePixelRatio || 1;
    const side = Math.round(size * density);
    canvas.width = side;
    canvas.height = side;
    const gap = ruled ? Math.max(1, Math.round((size / columns) * density * 0.08)) : 0;
    const edge = (i: number, count: number) => Math.round((i * side) / count);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const color = paint(x, y);
        if (!color) continue;
        context.fillStyle = color;
        const left = edge(x, columns);
        const top = edge(y, rows);
        context.fillRect(
          left,
          top,
          edge(x + 1, columns) - left - gap,
          edge(y + 1, rows) - top - gap,
        );
      }
    }
    if (selected !== null) {
      const x = selected % columns;
      const y = Math.floor(selected / columns);
      context.strokeStyle = "#fbbf24";
      context.lineWidth = 2 * density;
      context.strokeRect(
        edge(x, columns),
        edge(y, rows),
        edge(x + 1, columns) - edge(x, columns) - gap,
        edge(y + 1, rows) - edge(y, rows) - gap,
      );
    }
  }, [columns, rows, size, paint, ruled, selected]);

  function handlePointer(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - box.left) / box.width) * columns);
    const y = Math.floor(((event.clientY - box.top) / box.height) * rows);
    if (x >= 0 && x < columns && y >= 0 && y < rows) onSelect?.(y * columns + x);
  }

  function handleKey(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
    if (!step || selected === null) return;
    event.preventDefault();
    const next = selected + step;
    if (next >= 0 && next < columns * rows) onSelect?.(next);
  }

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      tabIndex={onSelect ? 0 : undefined}
      onPointerMove={onSelect && handlePointer}
      onPointerDown={onSelect && handlePointer}
      onKeyDown={onSelect && handleKey}
      className={`shrink-0 rounded-[3px] ${onSelect ? "cursor-crosshair" : ""}`}
      style={{ width: size, height: size }}
    />
  );
}

export const BIT_ON = "#e4e4e7";
export const BIT_OFF = "#3f3f46";
export const BIT_SAME = "#27272a";
export const BIT_FLIPPED = "#e24d8b";
