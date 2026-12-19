"use client";

import { useCallback } from "react";
import {
  ALGORITHMS,
  between,
  columnsOf,
  type Algorithm,
  type AlgorithmId,
  type Cutoffs,
  type Fingerprints,
} from "@/lib/algorithms";
import type { Relation } from "@/lib/library";
import { ModelLoader } from "./ModelLoader";
import { BIT_FLIPPED, BIT_OFF, BIT_ON, BIT_SAME, Pixels } from "./Pixels";
import { Verdict } from "./Verdict";

export type Ranges = Partial<Record<AlgorithmId, [number, number]>>;

interface MethodTableProps {
  original: Fingerprints;
  candidate: Fingerprints;
  relation: Relation | null;
  cutoffs: Cutoffs;
  /** Where unrelated pictures usually land, once the library is hashed. */
  ranges: Ranges;
  selected: AlgorithmId;
  onSelect: (id: AlgorithmId) => void;
}

const GRID =
  "grid grid-cols-[226px_44px_44px_44px_minmax(140px,1fr)_72px_88px] gap-x-4 items-center px-3";

function headline(matched: number, compared: number, relation: Relation | null): string {
  const methods = `${matched} of ${compared} methods`;
  if (relation === "copy") return `${methods} recognize the copy`;
  if (relation === null) return `${methods} call these the same picture`;
  if (matched === 0) return "Every method tells these apart";
  return `${methods} ${matched === 1 ? "mistakes" : "mistake"} this for the original`;
}

function Print({ algorithm, value }: { algorithm: Algorithm; value: Uint8Array }) {
  const columns = columnsOf(algorithm);
  const paint = useCallback(
    (x: number, y: number) => (value[y * columns + x] ? BIT_ON : BIT_OFF),
    [value, columns],
  );
  if (algorithm.kind === "color") return <Swatch color={value} />;
  return (
    <Pixels
      columns={columns}
      rows={value.length / columns}
      size={44}
      paint={paint}
      label="Fingerprint"
    />
  );
}

function Swatch({ color }: { color: Uint8Array }) {
  return (
    <span
      className="block w-11 h-11 rounded-[3px] border border-white/10"
      style={{ background: `rgb(${color.join(" ")})` }}
    />
  );
}

function Changed({ algorithm, a, b }: { algorithm: Algorithm; a: Uint8Array; b: Uint8Array }) {
  const columns = columnsOf(algorithm);
  const paint = useCallback(
    (x: number, y: number) => {
      const i = y * columns + x;
      return a[i] === b[i] ? BIT_SAME : BIT_FLIPPED;
    },
    [a, b, columns],
  );
  if (algorithm.kind === "color") {
    return (
      <span
        className="block w-11 h-11 rounded-[3px] border border-white/10"
        style={{
          background: `linear-gradient(135deg, rgb(${a.join(" ")}) 50%, rgb(${b.join(" ")}) 50%)`,
        }}
      />
    );
  }
  return (
    <Pixels
      columns={columns}
      rows={a.length / columns}
      size={44}
      paint={paint}
      label="Changed bits"
    />
  );
}

function Scale({
  algorithm,
  value,
  cutoff,
  range,
}: {
  algorithm: Algorithm;
  value: number;
  cutoff: number;
  range?: [number, number];
}) {
  const at = (v: number) => `${(Math.min(v, algorithm.size) / algorithm.size) * 100}%`;
  return (
    <span className="relative block h-11" aria-hidden="true">
      <span className="absolute inset-x-0 top-1/2 h-px bg-zinc-700" />
      {range && (
        <span
          className="absolute top-1/2 -translate-y-1/2 h-4 rounded-[2px] bg-zinc-700/70"
          style={{ left: at(range[0]), right: `calc(100% - ${at(range[1])})` }}
        />
      )}
      <span
        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-0.5 h-5 bg-amber-400"
        style={{ left: at(cutoff) }}
      />
      <span
        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-zinc-100 ring-2 ring-zinc-950"
        style={{ left: at(value) }}
      />
    </span>
  );
}

export function MethodTable({
  original,
  candidate,
  relation,
  cutoffs,
  ranges,
  selected,
  onSelect,
}: MethodTableProps) {
  const rows = ALGORITHMS.map((algorithm) => {
    const value = between(algorithm, original, candidate);
    return {
      algorithm,
      a: original[algorithm.id],
      b: candidate[algorithm.id],
      value,
      matches: value !== null && value <= cutoffs[algorithm.id],
    };
  });
  const compared = rows.filter((row) => row.value !== null);
  const matched = compared.filter((row) => row.matches).length;
  const rowClass = (id: AlgorithmId) =>
    `${GRID} w-full py-1 border-t border-zinc-800/80 text-left transition-colors ${
      selected === id ? "bg-zinc-800/70 shadow-[inset_2px_0_0_#fbbf24]" : "hover:bg-zinc-900"
    }`;
  const name = (algorithm: Algorithm) => (
    <span className="min-w-0">
      <span className="block text-sm font-medium text-zinc-100">{algorithm.name}</span>
      <span className="block text-[11px] leading-tight text-zinc-400">{algorithm.reads}</span>
    </span>
  );

  return (
    <section className="rounded-md bg-zinc-950 border border-zinc-800/90 overflow-x-auto">
      <div className="min-w-[720px]">
        <h2 aria-live="polite" className="px-3 pt-2.5 pb-2 text-base font-semibold text-zinc-100">
          {headline(matched, compared.length, relation)}
        </h2>
        <div className={`${GRID} pb-1.5 text-[11px] text-zinc-400`}>
          <span>Method</span>
          <span>Original</span>
          <span className="-ml-1">Candidate</span>
          <span>Changed</span>
          <span className="flex items-center justify-end gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-0.5 h-3 bg-amber-400" />
              Cutoff
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-2.5 rounded-[2px] bg-zinc-700/70" />
              Unrelated pictures
            </span>
          </span>
          <span className="text-right">Distance</span>
          <span />
        </div>
        {rows.map(({ algorithm, a, b, value, matches }) =>
          a && b && value !== null ? (
            <button
              key={algorithm.id}
              type="button"
              aria-pressed={selected === algorithm.id}
              onClick={() => onSelect(algorithm.id)}
              className={rowClass(algorithm.id)}
            >
              {name(algorithm)}
              <Print algorithm={algorithm} value={a} />
              <Print algorithm={algorithm} value={b} />
              <Changed algorithm={algorithm} a={a} b={b} />
              <Scale
                algorithm={algorithm}
                value={value}
                cutoff={cutoffs[algorithm.id]}
                range={ranges[algorithm.id]}
              />
              <span className="text-right font-mono tabular-nums text-sm text-zinc-100">
                {value}
                <span className="text-[11px] text-zinc-500"> / {algorithm.size}</span>
              </span>
              <Verdict
                matches={matches}
                wrong={relation !== null && matches !== (relation === "copy")}
              />
            </button>
          ) : (
            // No fingerprint yet: the model's download button can't sit inside a row button.
            <div key={algorithm.id} className={rowClass(algorithm.id)}>
              <button
                type="button"
                aria-pressed={selected === algorithm.id}
                onClick={() => onSelect(algorithm.id)}
                className="text-left"
              >
                {name(algorithm)}
              </button>
              <span className="col-span-6 min-h-11 flex items-center">
                <ModelLoader />
              </span>
            </div>
          ),
        )}
      </div>
    </section>
  );
}
