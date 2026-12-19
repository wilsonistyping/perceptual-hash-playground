"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  ALGORITHMS,
  algorithmById,
  distance,
  type AlgorithmId,
  type Cutoffs,
  type Fingerprints,
} from "@/lib/algorithms";
import { REPOSTS, type Edit } from "@/lib/edits";
import {
  libraryUrl,
  relation,
  type Hashed,
  type LibraryEntry,
  type Relation,
  type Repost,
} from "@/lib/library";
import { CutoffSlider } from "./CutoffSlider";
import { MethodInfo } from "./MethodInfo";

interface SearchControlsProps {
  algorithmId: AlgorithmId;
  onAlgorithm: (id: AlgorithmId) => void;
  cutoffs: Cutoffs;
  onCutoff: (id: AlgorithmId, value: number) => void;
}

export function SearchControls({ algorithmId, onAlgorithm, cutoffs, onCutoff }: SearchControlsProps) {
  const algorithm = algorithmById[algorithmId];
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Method" className="grid grid-cols-2 gap-x-2 max-lg:gap-y-2 lg:grid-cols-1">
        {ALGORITHMS.map((option, i) => (
          <div
            key={option.id}
            className={`relative flex rounded-md transition-colors max-lg:odd:[&_[role=tooltip]]:left-0 ${
              i > 0 && option.kind !== ALGORITHMS[i - 1].kind ? "lg:method-break" : ""
            } ${
              option.id === algorithmId ? "bg-zinc-700" : "hover:bg-zinc-800"
            }`}
          >
            <button
              type="button"
              role="radio"
              aria-checked={option.id === algorithmId}
              onClick={() => onAlgorithm(option.id)}
              className="flex flex-1 items-center justify-between px-2 h-7 text-left text-sm font-medium text-zinc-100"
            >
              {option.name}
              {option.id === algorithmId && <ChevronRight size={16} />}
            </button>
            <MethodInfo algorithm={option} />
          </div>
        ))}
      </div>
      {algorithm.cutoff ? (
        <CutoffSlider
          algorithm={algorithm}
          label={algorithm.kind === "color" ? "Cutoff" : "Cutoff (bits)"}
          value={cutoffs[algorithmId]}
          onChange={(value) => onCutoff(algorithmId, value)}
        />
      ) : (
        <p className="text-xs text-zinc-400">Exact file match</p>
      )}
    </div>
  );
}

interface Found {
  id: string;
  title: string;
  note: string;
  url: string;
  relation: Relation;
  distance: number;
  open: () => void;
}

type Target = { result: Found; source: "plot" | "card" };

function useHighlight(results: Found[]) {
  const [pointer, setPointer] = useState<Target | null>(null);
  const [focus, setFocus] = useState<Target | null>(null);
  const active = pointer ?? focus;
  return {
    current: active && results.includes(active.result) ? active : null,
    bind: (result: Found, source: Target["source"]) => ({
      onPointerEnter: () => setPointer({ result, source }),
      onPointerLeave: () => setPointer(null),
      onFocus: () => {
        setPointer(null);
        setFocus({ result, source });
      },
      onBlur: () => setFocus(null),
    }),
  };
}

interface Lane {
  relation: Relation;
  label: string;
  all: Found[];
  matched: number;
}

interface SearchViewProps {
  algorithmId: AlgorithmId;
  cutoff: number;
  original: Fingerprints;
  entry: LibraryEntry | null;
  library: Hashed[];
  reposts: Repost[];
  onOpenEntry: (entry: LibraryEntry) => void;
  onOpenEdit: (edit: Edit) => void;
}

const LANES: { relation: Relation; label: string }[] = [
  { relation: "copy", label: "Copies" },
  { relation: "lookalike", label: "Lookalikes" },
  { relation: "unrelated", label: "Unrelated" },
];

const isWrong = (result: Found, matches: boolean) => matches !== (result.relation === "copy");

export function SearchView({
  algorithmId,
  cutoff,
  original,
  entry,
  library,
  reposts,
  onOpenEntry,
  onOpenEdit,
}: SearchViewProps) {
  const algorithm = algorithmById[algorithmId];

  const results = useMemo<Found[]>(() => {
    const edited = reposts.map((repost) => ({
      id: `edit-${repost.id}`,
      title: repost.label,
      note: "Edited copy",
      url: repost.picture.url,
      relation: "copy" as const,
      distance: distance(algorithm, original[algorithm.id], repost.prints[algorithm.id]),
      open: () => onOpenEdit(REPOSTS.find(({ id }) => id === repost.id)!.edit),
    }));
    const others = library
      .filter((hashed) => hashed.entry.id !== entry?.id)
      .map((hashed) => ({
        id: hashed.entry.id,
        title: hashed.entry.title,
        note: hashed.entry.note,
        url: libraryUrl(hashed.entry),
        relation: entry ? relation(entry, hashed.entry) : ("unrelated" as const),
        distance: distance(algorithm, original[algorithm.id], hashed.prints[algorithm.id]),
        open: () => onOpenEntry(hashed.entry),
      }));
    return [...edited, ...others].sort((a, b) => a.distance - b.distance);
  }, [algorithm, original, entry, library, reposts, onOpenEntry, onOpenEdit]);

  const highlight = useHighlight(results);
  const matched = results.filter((result) => result.distance <= cutoff);
  const missed = results.filter((result) => result.distance > cutoff);
  const lanes: Lane[] = LANES.map((lane) => {
    const all = results.filter((result) => result.relation === lane.relation);
    return { ...lane, all, matched: all.filter((result) => result.distance <= cutoff).length };
  }).filter((lane) => lane.all.length > 0);

  return (
    <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
      <section className="rounded-md border border-zinc-800 bg-zinc-950 p-3">
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-300">
          <h2 className="mr-auto w-full text-sm font-semibold text-zinc-100 sm:w-auto">
            {algorithm.kind === "color" ? "Color distance" : "Distance (bits)"}
          </h2>
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-full bg-good" /> Match
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2 rotate-45 bg-bad" /> False match
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-full bg-zinc-500" /> No match
          </span>
          {algorithm.cutoff && (
            <span className="flex items-center gap-1 tabular-nums">
              <span className="h-3 w-0.5 bg-amber-400" /> Cutoff {cutoff}
            </span>
          )}
        </div>
        <StripPlot
          lanes={lanes}
          cutoff={cutoff}
          maxCutoff={algorithm.cutoff?.max}
          highlight={highlight}
        />
      </section>
      <section
        aria-label="Search results"
        className="relative rounded-md border border-zinc-800 bg-zinc-950 lg:min-h-64 lg:flex-1"
      >
        <div className="space-y-3 p-3 lg:absolute lg:inset-0 lg:overflow-y-auto [color-scheme:dark]">
          <Results title="Matches" results={matched} matches highlight={highlight} />
          <Results title="No match" results={missed} matches={false} highlight={highlight} />
        </div>
      </section>
    </div>
  );
}

// Place each result at its measured distance, stacking close neighbors on narrow screens.
function stack(lane: Lane, end: number, width: number, dot: number) {
  const right: number[] = [];
  const dots = lane.all.map((result) => {
    const x = (result.distance / end) * width;
    let level = right.findIndex((edge) => edge <= x);
    if (level === -1) level = right.length;
    right[level] = x + dot;
    return { result, level };
  });
  return { ...lane, dots, height: Math.max(40, right.length * dot + 6) };
}

function StripPlot({
  lanes,
  cutoff,
  maxCutoff,
  highlight,
}: {
  lanes: Lane[];
  cutoff: number;
  maxCutoff?: number;
  highlight: ReturnType<typeof useHighlight>;
}) {
  const active = highlight.current;
  const hovered = active?.source === "plot" ? active.result : null;
  const plot = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(300);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(plot.current!);
    return () => observer.disconnect();
  }, []);

  const furthest = Math.max(maxCutoff ?? 0, ...lanes.flatMap((lane) => lane.all.map((r) => r.distance)));
  const step = [5, 10, 20, 25, 50, 100].find((s) => furthest / s <= 8) ?? 100;
  const end = Math.max(step, Math.ceil(furthest / step) * step);
  const at = (v: number) => `${(v / end) * 100}%`;
  const ticks = Array.from({ length: end / step + 1 }, (_, i) => i * step);
  const dot = width < 400 ? 7 : 10;
  const rows = lanes.map((lane) => stack(lane, end, width, dot));

  return (
    <div className="grid grid-cols-[76px_1fr] gap-x-2 sm:grid-cols-[108px_1fr]">
      <div>
        {rows.map((lane) => (
          <div key={lane.relation} className="flex flex-col justify-center" style={{ height: lane.height }}>
            <span className="text-xs text-zinc-200">{lane.label}</span>
            <span className="text-xs tabular-nums text-zinc-400">
              {lane.matched}/{lane.all.length} <span className="sr-only">matched</span>
            </span>
          </div>
        ))}
      </div>
      <div ref={plot} className="relative mx-2.5">
        {maxCutoff !== undefined && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-5 left-0 border-r-2 border-amber-400 bg-amber-400/5"
            style={{ width: at(cutoff) }}
          />
        )}
        {rows.map((lane) => (
          <div
            key={lane.relation}
            className="relative border-b border-zinc-800"
            style={{ height: lane.height }}
          >
            {lane.dots.map(({ result, level }) => {
              const selected = active?.result === result;
              const matches = result.distance <= cutoff;
              const falseMatch = matches && isWrong(result, matches);
              return (
                <button
                  key={result.id}
                  type="button"
                  aria-label={`Compare ${result.title}, ${result.note}, distance ${result.distance}`}
                  onClick={result.open}
                  {...highlight.bind(result, "plot")}
                  className={`absolute -translate-x-1/2 cursor-pointer p-px ${selected ? "z-10" : ""}`}
                  style={{ width: dot, height: dot, left: at(result.distance), bottom: 2 + level * dot }}
                >
                  <span
                    className={`pointer-events-none block size-full ${
                      selected ? "scale-150 ring-2 ring-white" : "ring-1 ring-zinc-950"
                    } ${
                      falseMatch ? "rotate-45 bg-bad" : matches ? "rounded-full bg-good" : "rounded-full bg-zinc-500"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        ))}
        <div className="relative h-5">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute top-1 -translate-x-1/2 font-mono text-[11px] text-zinc-400"
              style={{ left: at(tick) }}
            >
              {tick}
            </span>
          ))}
        </div>
        {hovered && (
          <div
            className="pointer-events-none absolute top-full z-20 mt-1 flex w-52 max-w-full items-center gap-2 rounded-md border border-zinc-700 bg-zinc-900 p-1.5 shadow-xl"
            style={{ left: `clamp(0px, calc(${at(hovered.distance)} - 6.5rem), 100% - 13rem)` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={hovered.url} alt="" className="size-12 object-contain" />
            <span className="text-xs text-zinc-200">
              <span className="block">{hovered.title}</span>
              <span className="block text-zinc-400">{hovered.note}</span>
              <span className="block tabular-nums">Distance {hovered.distance}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function Results({
  title,
  results,
  matches,
  highlight,
}: {
  title: string;
  results: Found[];
  matches: boolean;
  highlight: ReturnType<typeof useHighlight>;
}) {
  return (
    <div>
      <h2 className="mb-1.5 text-sm font-semibold text-zinc-100">
        {title} <span className="font-normal text-zinc-400 tabular-nums">{results.length}</span>
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-1.5">
        {results.map((result) => {
          const wrong = isWrong(result, matches);
          return (
            <li key={result.id}>
              <button
                type="button"
                onClick={result.open}
                {...highlight.bind(result, "card")}
                title={`${result.title}, ${result.note}, distance ${result.distance}`}
                className={`w-full cursor-pointer overflow-hidden rounded-md border bg-zinc-900 text-left ${
                  highlight.current?.result === result ? "ring-2 ring-white" : ""
                } ${
                  wrong ? "border-bad" : "border-zinc-800"
                }`}
              >
                <span className="relative block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={result.url} alt="" className="h-20 w-full bg-zinc-950 object-contain" />
                  {wrong && (
                    <span className="absolute top-1 left-1 rounded-[3px] bg-bad px-1 text-[11px] font-medium text-zinc-950">
                      {matches ? "False match" : "Missed"}
                    </span>
                  )}
                  <span className="absolute bottom-0 right-0 rounded-tl bg-black/80 px-1 font-mono text-xs text-zinc-100">
                    <span className="sr-only">Distance </span>{result.distance}
                  </span>
                </span>
                <span className="block px-1.5 py-1 text-[11px] leading-tight">
                  <span className="block truncate text-zinc-200">{result.title}</span>
                  <span className="block truncate text-zinc-400">{result.note}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
