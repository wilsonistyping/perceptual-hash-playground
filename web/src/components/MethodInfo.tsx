"use client";

import { useId, useRef, useState } from "react";
import { Info } from "lucide-react";
import type { Algorithm } from "@/lib/algorithms";

/** The card is this wide, so it flips to the other edge where it would leave the window. */
const CARD_WIDTH = 256;

/**
 * A circled i that shows how a method works, on hover or on click.
 * The card hangs below the nearest positioned ancestor, so give the method's box `relative`.
 */
export function MethodInfo({ algorithm }: { algorithm: Algorithm }) {
  const [open, setOpen] = useState<"hover" | "pinned" | null>(null);
  const [fromRight, setFromRight] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  function show(how: "hover" | "pinned") {
    const box = button.current?.offsetParent?.getBoundingClientRect();
    if (box) setFromRight(box.left + CARD_WIDTH > window.innerWidth - 12);
    setOpen(how);
  }

  return (
    <span
      className="flex shrink-0"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && open === null) show("hover");
      }}
      onPointerLeave={() => {
        if (open === "hover") setOpen(null);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-label={`About ${algorithm.name}`}
        aria-expanded={open !== null}
        aria-describedby={open ? id : undefined}
        onClick={() => (open === "pinned" ? setOpen(null) : show("pinned"))}
        onBlur={() => setOpen(null)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(null);
        }}
        className="px-1.5 flex items-center text-zinc-500 hover:text-zinc-200"
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          style={{ width: CARD_WIDTH }}
          className={`absolute z-30 top-full mt-1 p-2.5 rounded-md bg-zinc-900 border border-zinc-700 shadow-xl text-xs leading-snug text-left font-normal text-zinc-200 ${
            fromRight ? "right-0" : "left-0"
          }`}
        >
          <span className="block">{algorithm.method}</span>
          <span className="block mt-1.5 text-zinc-400">Weak spot: {algorithm.weakness}.</span>
        </span>
      )}
    </span>
  );
}
