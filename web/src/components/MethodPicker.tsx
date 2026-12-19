"use client";

import {
  ALGORITHMS,
  between,
  type AlgorithmId,
  type Cutoffs,
  type Fingerprints,
} from "@/lib/algorithms";
import { MethodInfo } from "./MethodInfo";

interface MethodPickerProps {
  original: Fingerprints;
  candidate: Fingerprints;
  cutoffs: Cutoffs;
  selected: AlgorithmId;
  onSelect: (id: AlgorithmId) => void;
}

/** Every method's verdict at a glance: a green bar for a match, red for none. Pick one to open it. */
export function MethodPicker({ original, candidate, cutoffs, selected, onSelect }: MethodPickerProps) {
  const rows = ALGORITHMS.map((algorithm) => {
    const value = between(algorithm, original, candidate);
    // No verdict until the method has hashed both pictures.
    return { algorithm, matches: value === null ? null : value <= cutoffs[algorithm.id] };
  });
  const judged = rows.filter((row) => row.matches !== null);

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {judged.filter((row) => row.matches).length} of {judged.length} methods match
      </p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-1.5">
        {rows.map(({ algorithm, matches }) => (
          <div
            key={algorithm.id}
            className={`relative flex rounded-md border transition-colors ${
              selected === algorithm.id
                ? "bg-zinc-800 border-amber-400"
                : "bg-zinc-950 border-zinc-800/90 hover:bg-zinc-900"
            }`}
          >
            <button
              type="button"
              aria-pressed={selected === algorithm.id}
              onClick={() => onSelect(algorithm.id)}
              className="flex-1 min-w-0 flex text-left"
            >
              <span
                aria-hidden="true"
                className={`w-5 shrink-0 rounded-l-[5px] ${
                  matches === null ? "bg-zinc-700" : matches ? "bg-good" : "bg-bad"
                }`}
              />
              <span className="pl-2 py-2 text-sm font-medium text-zinc-100 truncate">
                {algorithm.name}
              </span>
              <span className="sr-only">
                {matches === null ? "model not loaded" : matches ? "match" : "no match"}
              </span>
            </button>
            <MethodInfo algorithm={algorithm} />
          </div>
        ))}
      </div>
    </>
  );
}
