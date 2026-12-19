"use client";

import { useMemo, useState } from "react";
import {
  ALGORITHMS,
  algorithmById,
  between,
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
import { useModel } from "@/lib/model";
import { CutoffSlider } from "./CutoffSlider";
import { MethodInfo } from "./MethodInfo";
import { ModelLoader } from "./ModelLoader";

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
      <div role="radiogroup" aria-label="Method" className="flex flex-col">
        {ALGORITHMS.map((option) => (
          <div
            key={option.id}
            className={`relative flex rounded-md transition-colors ${
              option.id === algorithmId ? "bg-zinc-800" : "hover:bg-zinc-900"
            }`}
          >
            <button
              type="button"
              role="radio"
              aria-checked={option.id === algorithmId}
              onClick={() => onAlgorithm(option.id)}
              className="flex-1 px-2 py-1.5 text-left text-xs font-medium text-zinc-100"
            >
              {option.name}
            </button>
            <MethodInfo algorithm={option} />
          </div>
        ))}
      </div>
      {algorithm.cutoff ? (
        <CutoffSlider
          algorithm={algorithm}
          label="Cutoff"
          value={cutoffs[algorithmId]}
          onChange={(value) => onCutoff(algorithmId, value)}
        />
      ) : (
        <p className="text-xs text-zinc-400">Matches only an identical file, so there is no cutoff.</p>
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
  const needsModel = useModel().status !== "ready" && algorithm.kind === "learned";

  const results = useMemo<Found[]>(() => {
    const edited = reposts.map((repost) => ({
      id: `edit-${repost.id}`,
      title: repost.label,
      note: "Edited copy",
      url: repost.picture.url,
      relation: "copy" as const,
      distance: between(algorithm, original, repost.prints),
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
        distance: between(algorithm, original, hashed.prints),
        open: () => onOpenEntry(hashed.entry),
      }));
    // A picture the method hasn't hashed yet has no distance to rank it by.
    return [...edited, ...others]
      .filter((result): result is Found => result.distance !== null)
      .sort((a, b) => a.distance - b.distance);
  }, [algorithm, original, entry, library, reposts, onOpenEntry, onOpenEdit]);

  const matched = results.filter((result) => result.distance <= cutoff);
  const missed = results.filter((result) => result.distance > cutoff);
  const lanes: Lane[] = LANES.map((lane) => {
    const all = results.filter((result) => result.relation === lane.relation);
    return { ...lane, all, matched: all.filter((result) => result.distance <= cutoff).length };
  }).filter((lane) => lane.all.length > 0);

  if (needsModel) {
    return (
      <section className="rounded-md bg-zinc-950 border border-zinc-800/90 p-3">
        <ModelLoader />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <section className="rounded-md bg-zinc-950 border border-zinc-800/90 p-3">
        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-300">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-good" /> Correct match
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-bad" /> False match
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-zinc-500" /> No match
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-0.5 bg-amber-400" /> Cutoff
          </span>
        </div>
        <StripPlot lanes={lanes} cutoff={cutoff} size={algorithm.size} />
      </section>
      <section className="rounded-md bg-zinc-950 border border-zinc-800/90 p-3 flex flex-col gap-3">
        <Results title="Match" results={matched} matches />
        <Results title="No match" results={missed} matches={false} />
      </section>
    </div>
  );
}

const LANE_HEIGHT = 48;
const DOT = 10;
const MAX_STACK = 4;

/** Dots that share a spot pile upwards. */
function stack(lane: Lane, end: number): { result: Found; level: number }[] {
  const heights = new Map<number, number>();
  return lane.all.map((result) => {
    const spot = Math.round((result.distance / end) * 80);
    const level = heights.get(spot) ?? 0;
    heights.set(spot, level + 1);
    return { result, level: Math.min(level, MAX_STACK - 1) };
  });
}

function StripPlot({ lanes, cutoff, size }: { lanes: Lane[]; cutoff: number; size: number }) {
  const [hovered, setHovered] = useState<Found | null>(null);
  const furthest = Math.max(cutoff, ...lanes.flatMap((lane) => lane.all.map((r) => r.distance)));
  const step = [5, 10, 20, 25, 50, 100].find((s) => furthest / s <= 8) ?? 100;
  const end = Math.min(Math.ceil((furthest + 1) / step) * step, Math.ceil(size / step) * step);
  const at = (v: number) => `${(v / end) * 100}%`;
  const ticks = Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step);

  return (
    <div className="grid grid-cols-[120px_1fr] gap-x-4">
      <div>
        {lanes.map((lane) => (
          <div
            key={lane.relation}
            className="flex flex-col justify-center"
            style={{ height: LANE_HEIGHT }}
          >
            <span className="text-xs text-zinc-200">{lane.label}</span>
            <span className="text-[11px] text-zinc-400 tabular-nums">
              {lane.matched} of {lane.all.length} matched
            </span>
          </div>
        ))}
      </div>
      <div className="relative mx-2">
        {lanes.map((lane) => (
          <div
            key={lane.relation}
            className="relative border-b border-zinc-800"
            style={{ height: LANE_HEIGHT }}
          >
            {stack(lane, end).map(({ result, level }) => {
              const matches = result.distance <= cutoff;
              return (
                <button
                  key={result.id}
                  type="button"
                  aria-label={`${result.title}, ${result.note}, distance ${result.distance}`}
                  onClick={result.open}
                  onPointerEnter={() => setHovered(result)}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={() => setHovered(result)}
                  onBlur={() => setHovered(null)}
                  className="absolute -translate-x-1/2 p-px"
                  style={{
                    width: DOT,
                    height: DOT,
                    left: at(result.distance),
                    bottom: 2 + level * DOT,
                  }}
                >
                  <span
                    className={`block w-full h-full rounded-full ${
                      !matches ? "bg-zinc-500" : isWrong(result, matches) ? "bg-bad" : "bg-good"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        ))}
        <div
          aria-hidden="true"
          className="absolute top-0 w-0.5 -translate-x-1/2 bg-amber-400 pointer-events-none"
          style={{ left: at(cutoff), height: lanes.length * LANE_HEIGHT }}
        />
        <div className="relative h-5">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute top-1 -translate-x-1/2 text-[10px] font-mono tabular-nums text-zinc-500"
              style={{ left: at(tick) }}
            >
              {tick}
            </span>
          ))}
        </div>
        {hovered && (
          <div
            className="absolute z-20 top-full mt-1 flex items-center gap-2 p-1.5 pr-3 rounded-md bg-zinc-900 border border-zinc-700 shadow-xl pointer-events-none w-max"
            style={
              hovered.distance / end > 0.6
                ? { right: `calc(100% - ${at(hovered.distance)})` }
                : { left: at(hovered.distance) }
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={hovered.url} alt="" className="w-12 h-12 object-cover rounded-[3px]" />
            <span className="text-xs text-zinc-200">
              <span className="block">{hovered.title}</span>
              <span className="block text-zinc-400">{hovered.note}</span>
              <span className="block font-mono tabular-nums">{hovered.distance}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function Results({ title, results, matches }: { title: string; results: Found[]; matches: boolean }) {
  return (
    <div>
      <h2 className="mb-1.5 text-sm font-semibold text-zinc-100">
        {title} <span className="font-normal text-zinc-400 tabular-nums">{results.length}</span>
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(124px,1fr))] gap-2">
        {results.map((result) => {
          const wrong = isWrong(result, matches);
          return (
            <li key={result.id}>
              <button
                type="button"
                onClick={result.open}
                className={`w-full rounded-md overflow-hidden border text-left bg-zinc-900 ${
                  wrong ? "border-bad" : "border-zinc-800 hover:border-zinc-500"
                }`}
              >
                <span className="relative block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={result.url}
                    alt=""
                    className="w-full aspect-[4/3] object-contain bg-zinc-950"
                  />
                  {wrong && (
                    <span className="absolute top-1 left-1 px-1.5 rounded-[3px] bg-bad text-[11px] font-medium text-zinc-950">
                      {matches ? "Wrong" : "Missed"}
                    </span>
                  )}
                </span>
                <span className="flex items-start justify-between gap-1 px-1.5 py-1 text-[11px] leading-tight">
                  <span className="min-w-0">
                    <span className="block truncate text-zinc-200">{result.title}</span>
                    <span className="block truncate text-zinc-400">{result.note}</span>
                  </span>
                  <span className="font-mono tabular-nums text-zinc-200">{result.distance}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
