"use client";

import { Check, ChevronRight, Minus, X } from "lucide-react";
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
        <span className="flex items-center gap-1">
          <Check size={15} className="text-good" />
          Match
        </span>
        <span className="flex items-center gap-1">
          <X size={15} className="text-bad" />
          No match
        </span>
      </div>
      <p aria-live="polite" className="sr-only">
        {judged.filter((row) => row.matches).length} of {judged.length} methods match
      </p>
      {rows.map(({ algorithm, matches }) => {
        const active = selected === algorithm.id;
        const Icon = matches === null ? Minus : matches ? Check : X;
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
              <span
                aria-hidden="true"
                className={`w-5 self-stretch grid place-items-center text-zinc-950 ${
                  matches === null ? "bg-zinc-500" : matches ? "bg-good" : "bg-bad"
                }`}
              >
                <Icon size={14} strokeWidth={3} />
              </span>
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
