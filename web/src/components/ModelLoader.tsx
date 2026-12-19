"use client";

import { Download } from "lucide-react";
import { loadModel, MODEL_BYTES, useModel } from "@/lib/model";

const megabytes = (bytes: number) => Math.round(bytes / 1_000_000);

/**
 * The download button for DINOHash's model, then its progress. Nothing once it is loaded.
 * `compact` fits one line of small text, for a column heading.
 */
export function ModelLoader({ compact = false }: { compact?: boolean }) {
  const model = useModel();
  if (model.status === "ready") return null;

  if (model.status === "loading") {
    const total = megabytes(MODEL_BYTES);
    return (
      <span className="flex items-center gap-2 text-[11px] tabular-nums text-zinc-400">
        <span
          role="progressbar"
          aria-label="Model download"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={megabytes(model.loaded)}
          className={`${compact ? "w-8" : "w-16"} h-1 rounded-full bg-zinc-800 overflow-hidden`}
        >
          <span
            className="block h-full bg-amber-400"
            style={{ width: `${(model.loaded / MODEL_BYTES) * 100}%` }}
          />
        </span>
        <span className="whitespace-nowrap">
          {megabytes(model.loaded)} / {total} MB
        </span>
      </span>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
      {model.status === "failed" && (
        <span role="alert" className="text-red-300">
          Couldn&apos;t load the model.
        </span>
      )}
      <button
        type="button"
        onClick={loadModel}
        className={`inline-flex items-center gap-1.5 text-zinc-100 whitespace-nowrap ${
          compact
            ? "underline decoration-zinc-600 underline-offset-2 hover:decoration-zinc-300"
            : "px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 border border-zinc-700"
        }`}
      >
        {!compact && <Download className="w-3 h-3 text-zinc-400" />}
        {model.status === "failed" ? "Retry" : "Load model"}
        <span className="tabular-nums text-zinc-400 no-underline">{megabytes(MODEL_BYTES)} MB</span>
      </button>
    </span>
  );
}
