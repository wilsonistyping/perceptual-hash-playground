"use client";

import { ALGORITHMS, type AlgorithmId, type Cutoffs } from "@/lib/algorithms";
import { REPOSTS, type Edit } from "@/lib/edits";
import { WORKS, type Distances, type Relation, type Repost } from "@/lib/library";

interface StressViewProps {
  cutoffs: Cutoffs;
  byRepost: Record<string, Distances> | null;
  done: number;
  pairs: Record<Relation, Distances> | null;
  reposts: Repost[];
  onOpen: (edit: Edit, algorithm: AlgorithmId) => void;
}

const GRID =
  "grid grid-cols-[minmax(90px,2.5fr)_repeat(6,minmax(0,1fr))] gap-px @min-[540px]:grid-cols-[minmax(158px,1.4fr)_repeat(6,minmax(0,1fr))] @min-[540px]:gap-0.5";
const FOUND = "#2370cd";
const MISTAKE = "#e76624";

interface CellProps {
  label: string;
  distances: number[];
  cutoff: number;
  hue: string;
  onClick?: () => void;
}

function Cell({ label, distances, cutoff, hue, onClick }: CellProps) {
  const matched = distances.filter((d) => d <= cutoff).length;
  const share = distances.length > 0 ? matched / distances.length : 0;
  const text = `${label}, ${matched}/${distances.length} matches`;
  const percent =
    share > 0 && share < 0.01 ? "<1%" : share > 0.99 && share < 1 ? ">99%" : `${Math.round(share * 100)}%`;
  const className =
    "flex min-h-9 items-center justify-center rounded-xs tabular-nums @min-[800px]:justify-between @min-[800px]:px-2.5";
  const style = { background: `color-mix(in oklab, #1c1c1f, ${hue} ${Math.round(share * 85)}%)` };
  const content = distances.length > 0 && (
    <>
      <span className="text-[11px] text-white @min-[540px]:text-sm">{percent}</span>
      <span className="hidden text-xs text-zinc-200 @min-[800px]:block">
        {matched}/{distances.length}
      </span>
    </>
  );
  if (!onClick) {
    return (
      <div title={text} className={className} style={style}>
        <span className="sr-only">{label}, </span>
        {content}
      </div>
    );
  }
  return (
    <button
      type="button"
      title={text}
      aria-label={text}
      onClick={onClick}
      className={`${className} cursor-pointer hover:z-10 hover:outline-2 hover:outline-zinc-300 focus-visible:z-10`}
      style={style}
    >
      {content}
    </button>
  );
}

export function StressView({ cutoffs, byRepost, done, pairs, reposts, onOpen }: StressViewProps) {
  const pairRow = (label: string, relation: Relation, hue: string) => (
    <div className={GRID}>
      <div className="flex items-center text-[11px] leading-tight text-zinc-200 @min-[540px]:pl-11 @min-[540px]:text-xs">
        {label}
      </div>
      {ALGORITHMS.map((algorithm) => (
        <Cell
          key={algorithm.id}
          label={`${algorithm.name}, ${label}`}
          distances={pairs?.[relation][algorithm.id] ?? []}
          cutoff={cutoffs[algorithm.id]}
          hue={hue}
        />
      ))}
    </div>
  );

  return (
    <section className="@container rounded-md border border-zinc-800 bg-zinc-950 p-1.5 sm:p-3">
      <div
        role="progressbar"
        aria-label="Pictures tested"
        aria-valuemin={0}
        aria-valuemax={WORKS.length}
        aria-valuenow={done}
        className={`mb-1 h-1 rounded-full bg-zinc-800 overflow-hidden ${
          done === WORKS.length ? "invisible" : ""
        }`}
      >
        <div className="h-full bg-amber-400" style={{ width: `${(done / WORKS.length) * 100}%` }} />
      </div>
      <div>
        <div className={`${GRID} sticky top-0 z-20 items-end bg-zinc-950 py-1.5`}>
          <h2 className="text-xs font-semibold text-zinc-100 @min-[540px]:text-sm">Copies found</h2>
          {ALGORITHMS.map((algorithm) => (
            <div
              key={algorithm.id}
              className="text-center text-[11px] font-medium text-zinc-100 @min-[540px]:text-xs @min-[800px]:px-2.5 @min-[800px]:text-left"
            >
              <span className="hidden @min-[800px]:inline">{algorithm.name}</span>
              <span className="@min-[800px]:hidden" title={algorithm.name}>
                {algorithm.kind === "file" ? "SHA" : algorithm.kind === "color" ? "Color" : algorithm.name}
              </span>
              <div className="text-[10px] font-normal text-zinc-400 tabular-nums @min-[540px]:text-xs">
                {algorithm.cutoff ? `≤${cutoffs[algorithm.id]}` : "Exact"}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-px @min-[540px]:gap-0.5">
          {REPOSTS.map(({ id, label, edit }) => {
            const repost = reposts.find((made) => made.id === id);
            return (
              <div key={id} className={GRID}>
                <div className="flex items-center gap-1 pr-0.5 text-[11px] leading-tight text-zinc-200 @min-[540px]:gap-2 @min-[540px]:text-xs">
                  <span className="hidden size-6 shrink-0 @min-[330px]:block @min-[540px]:size-9">
                    {repost && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={repost.picture.url} alt="" className="size-full object-contain" />
                    )}
                  </span>
                  {label}
                </div>
                {ALGORITHMS.map((algorithm) => (
                  <Cell
                    key={algorithm.id}
                    label={`${algorithm.name}, ${label}`}
                    distances={byRepost?.[id][algorithm.id] ?? []}
                    cutoff={cutoffs[algorithm.id]}
                    hue={FOUND}
                    onClick={() => onOpen(edit, algorithm.id)}
                  />
                ))}
              </div>
            );
          })}
          {pairRow("Other scans or photos", "copy", FOUND)}
        </div>

        <h2 className="mt-3 mb-1.5 text-xs font-semibold text-zinc-100 @min-[540px]:text-sm">
          False matches
        </h2>
        <div className="flex flex-col gap-px @min-[540px]:gap-0.5">
          {pairRow("Lookalikes", "lookalike", MISTAKE)}
          {pairRow("Unrelated", "unrelated", MISTAKE)}
        </div>
      </div>

    </section>
  );
}
