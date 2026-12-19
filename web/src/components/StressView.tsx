"use client";

import { ALGORITHMS, type AlgorithmId, type Cutoffs } from "@/lib/algorithms";
import { REPOSTS, type Edit } from "@/lib/edits";
import { WORKS, type Distances, type Relation, type Repost } from "@/lib/library";
import { useModel } from "@/lib/model";
import { ModelLoader } from "./ModelLoader";

interface StressViewProps {
  cutoffs: Cutoffs;
  byRepost: Record<string, Distances> | null;
  done: number;
  pairs: Record<Relation, Distances> | null;
  reposts: Repost[];
  onOpen: (edit: Edit, algorithm: AlgorithmId) => void;
}

const GRID = "grid grid-cols-[minmax(190px,1.4fr)_repeat(7,minmax(84px,1fr))] gap-[2px]";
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
  const text = `${label}: ${matched} of ${distances.length}`;
  const className = "h-9 w-full px-2.5 flex items-center justify-between gap-2 rounded-[3px] text-left";
  const style = { background: `color-mix(in oklab, #1c1c1f, ${hue} ${Math.round(share * 85)}%)` };
  const content = distances.length > 0 && (
    <>
      <span className="text-sm tabular-nums text-zinc-100">{Math.round(share * 100)}%</span>
      <span className="text-[11px] tabular-nums text-zinc-200/80">
        {matched}/{distances.length}
      </span>
    </>
  );
  if (!onClick) {
    return (
      <div title={text} className={className} style={style}>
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
      className={`${className} hover:outline-2 hover:outline-zinc-300`}
      style={style}
    >
      {content}
    </button>
  );
}

export function StressView({ cutoffs, byRepost, done, pairs, reposts, onOpen }: StressViewProps) {
  const modelReady = useModel().status === "ready";
  const pairRow = (label: string, relation: Relation, hue: string) => (
    <div className={GRID}>
      <div className="h-9 flex items-center pl-11 text-xs text-zinc-200">{label}</div>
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
    <section className="rounded-md bg-zinc-950 border border-zinc-800/90 p-3 overflow-x-auto">
      <div className="min-w-[850px]">
        <div className={`${GRID} mb-1.5`}>
          <h2 className="self-end text-sm font-semibold text-zinc-100">Copies recognized</h2>
          {ALGORITHMS.map((algorithm) => (
            <div key={algorithm.id} className="px-2.5">
              <div className="text-xs font-medium text-zinc-100">{algorithm.name}</div>
              {algorithm.kind === "learned" && !modelReady ? (
                <ModelLoader compact />
              ) : (
                <div className="text-[11px] text-zinc-400 tabular-nums">
                  {algorithm.cutoff ? `Cutoff ${cutoffs[algorithm.id]}` : "Identical files"}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-[2px]">
          {REPOSTS.map(({ id, label, edit }) => {
            const repost = reposts.find((made) => made.id === id);
            return (
              <div key={id} className={GRID}>
                <div className="h-9 flex items-center gap-2 text-xs text-zinc-200">
                  <span className="w-9 h-9 shrink-0">
                    {repost && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={repost.picture.url} alt="" className="w-9 h-9 object-contain" />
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
          {pairRow("Other scans and photos", "copy", FOUND)}
        </div>

        <h2 className="mt-4 mb-1.5 text-sm font-semibold text-zinc-100">
          Different pictures matched by mistake
        </h2>
        <div className="flex flex-col gap-[2px]">
          {pairRow("Lookalikes", "lookalike", MISTAKE)}
          {pairRow("Unrelated pictures", "unrelated", MISTAKE)}
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Pictures tested"
        aria-valuemin={0}
        aria-valuemax={WORKS.length}
        aria-valuenow={done}
        className={`mt-3 h-1 rounded-full bg-zinc-800 overflow-hidden ${
          done === WORKS.length ? "invisible" : ""
        }`}
      >
        <div className="h-full bg-amber-400" style={{ width: `${(done / WORKS.length) * 100}%` }} />
      </div>
    </section>
  );
}
