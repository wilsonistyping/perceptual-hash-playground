"use client";

import { useId, useState } from "react";
import { Info } from "lucide-react";
import type { Algorithm } from "@/lib/algorithms";

/** Anchor the explanation under the info button in either method list. */
export function MethodInfo({ algorithm }: { algorithm: Algorithm }) {
  const [open, setOpen] = useState<"hover" | "pinned" | null>(null);
  const id = useId();

  return (
    <span
      className="flex shrink-0"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && open === null) setOpen("hover");
      }}
      onPointerLeave={() => {
        if (open === "hover") setOpen(null);
      }}
    >
      <button
        type="button"
        aria-label={`About ${algorithm.name}`}
        aria-expanded={open !== null}
        aria-describedby={open ? id : undefined}
        onClick={() => (open === "pinned" ? setOpen(null) : setOpen("pinned"))}
        onBlur={() => setOpen(null)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(null);
        }}
        className="px-2.5 flex items-center text-zinc-400 hover:text-zinc-200"
      >
        <Info className="w-4 h-4" />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          style={{ width: "min(280px, 100vw - 48px)" }}
          className="absolute z-30 top-full right-0 p-3 rounded-md bg-zinc-900 border border-zinc-700 shadow-xl text-[13px] leading-snug text-left font-normal text-zinc-200"
        >
          <span className="block">
            {algorithm.kind === "waves"
              ? `Ranks ${algorithm.size} light and dark patterns by how closely they fit the picture. The top half get a 1, except for ties at the cutoff.`
              : algorithm.method}
          </span>
          <span className="block mt-1.5 text-zinc-400">{algorithm.weakness}</span>
        </span>
      )}
    </span>
  );
}
