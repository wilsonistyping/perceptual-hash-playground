"use client";

import { ChevronRight } from "lucide-react";
import {
  ALGORITHMS,
  between,
  type AlgorithmId,
  type Cutoffs,
  type Fingerprints,
} from "@/lib/algorithms";
import { useModel } from "@/lib/model";
import { MethodInfo } from "./MethodInfo";

interface MethodPickerProps {
  original: Fingerprints;
  candidate: Fingerprints;
  cutoffs: Cutoffs;
  selected: AlgorithmId;
  onSelect: (id: AlgorithmId) => void;
}

// Drawn on one 7-unit-wide box so the cross, tick and dash sit the same in every mark.
const GLYPHS = {
  match: "M3.5 7.5 6 10l4.5-5.5",
  miss: "m3.5 3.5 7 7m0-7-7 7",
  pending: "M3.5 7h7",
};

function Mark({ matches, className }: { matches: boolean | null; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`shrink-0 grid place-items-center text-zinc-950 ${
        matches === null ? "bg-zinc-500" : matches ? "bg-good" : "bg-bad"
      } ${className}`}
    >
      <svg
        viewBox="0 0 14 14"
        className="size-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={GLYPHS[matches === null ? "pending" : matches ? "match" : "miss"]} />
      </svg>
    </span>
  );
}

/**
 * Every method's verdict at a glance. The marks fill their rows and touch, so the seven read
 * as one green and red strip down the left. Pick a method to open it.
 */
export function MethodPicker({
  original,
  candidate,
  cutoffs,
  selected,
  onSelect,
}: MethodPickerProps) {
  const model = useModel();
  const pending =
    model.status === "ready"
      ? "Calculating"
      : model.status === "loading"
        ? "Loading"
        : "Needs model";
  const rows = ALGORITHMS.map((algorithm) => {
    const value = between(algorithm, original, candidate);
    // No verdict until the method has hashed both pictures.
    return { algorithm, matches: value === null ? null : value <= cutoffs[algorithm.id] };
  });
  const judged = rows.filter((row) => row.matches !== null);

  return (
    <section aria-label="Methods" className="border-b border-zinc-800 p-2">
      <div className="flex items-center gap-3 px-1 mb-1 text-xs text-zinc-300">
        <h2 className="mr-auto text-sm font-semibold text-zinc-100">Methods</h2>
        <span className="flex items-center gap-1.5">
          <Mark matches className="size-3.5" />
          Match
        </span>
        <span className="flex items-center gap-1.5">
          <Mark matches={false} className="size-3.5" />
          No match
        </span>
      </div>
      <p aria-live="polite" className="sr-only">
        {judged.filter((row) => row.matches).length} of {judged.length} methods match
      </p>
      {rows.map(({ algorithm, matches }) => {
        const active = selected === algorithm.id;
        return (
          <div
            key={algorithm.id}
            className={`relative flex rounded-sm ${active ? "bg-zinc-700" : "hover:bg-zinc-800"}`}
          >
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(algorithm.id)}
              className="flex-1 flex items-center gap-2.5 h-7 text-sm font-medium"
            >
              <Mark matches={matches} className="w-5 self-stretch" />
              {algorithm.name}
              <span className={matches === null ? "text-xs font-normal text-zinc-400" : "sr-only"}>
                {matches === null ? pending : matches ? "match" : "no match"}
              </span>
              {active && <ChevronRight size={16} className="ml-auto" />}
            </button>
            <MethodInfo algorithm={algorithm} />
          </div>
        );
      })}
    </section>
  );
}
