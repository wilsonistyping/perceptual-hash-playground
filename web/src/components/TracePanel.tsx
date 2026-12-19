"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  bestOrientation,
  columnsOf,
  distance,
  type Algorithm,
  type GridAlgorithm,
  type LearnedAlgorithm,
} from "@/lib/algorithms";
import {
  explainAnswer,
  explainBits,
  explainCount,
  explainRange,
  tellingAnswer,
} from "@/lib/explain";
import { bitsToHex, type BitHash } from "@/lib/hash/bits";
import { DINO_SIDE } from "@/lib/hash/dino";
import type { LearnedHash } from "@/lib/model";
import { createCanvas, type Picture } from "@/lib/picture";
import { ModelLoader } from "./ModelLoader";
import { BIT_FLIPPED, BIT_OFF, BIT_ON, BIT_SAME, Pixels } from "./Pixels";

const STAGE = 124;
const PICTURE_WIDTH = 140;

interface TracePanelProps {
  algorithm: Algorithm;
  original: Picture;
  candidate: Picture;
  /** DINOHash's answers for both pictures, once its model has given them. */
  learned: { original: LearnedHash | null; candidate: LearnedHash | null };
  cutoff: number;
  range?: [number, number];
}

export function TracePanel(props: TracePanelProps) {
  const { algorithm } = props;
  return (
    <section className="rounded-md bg-zinc-950 border border-zinc-800/90 p-3 flex flex-col xl:flex-row gap-x-6 gap-y-3">
      {algorithm.kind === "file" && <FileTrace {...props} />}
      {algorithm.kind === "color" && <ColorTrace {...props} />}
      {(algorithm.kind === "areas" || algorithm.kind === "waves") && (
        <GridTrace {...props} algorithm={algorithm} />
      )}
      {algorithm.kind === "learned" && <LearnedTrace {...props} algorithm={algorithm} />}
    </section>
  );
}

function Explanation({
  algorithm,
  children,
}: {
  algorithm: Algorithm;
  children: ReactNode;
}) {
  return (
    <div className="xl:w-[280px] shrink-0 flex flex-col gap-2 text-[13px] leading-snug text-zinc-300">
      <h2 className="text-base font-semibold text-zinc-100">{algorithm.name}</h2>
      <p>{algorithm.method}</p>
      {children}
    </div>
  );
}

function Stages({ labels, children }: { labels: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto min-w-0">
      <div
        className="grid gap-x-3 gap-y-2 items-center w-max"
        style={{
          gridTemplateColumns: `56px ${PICTURE_WIDTH}px repeat(${labels.length - 1}, auto)`,
        }}
      >
        <span />
        {labels.map((label) => (
          <span key={label} className="text-[11px] text-zinc-400">
            {label}
          </span>
        ))}
        {children}
      </div>
    </div>
  );
}

const RowLabel = ({ children }: { children: string }) => (
  <span className="text-[11px] text-zinc-400">{children}</span>
);

/** The picture, with whatever the selected answer looks at drawn on top. */
function Thumbnail({
  picture,
  alt,
  draw,
}: {
  picture: Picture;
  alt: string;
  draw?: (context: CanvasRenderingContext2D, width: number, height: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scale = Math.min(PICTURE_WIDTH / picture.width, STAGE / picture.height);
  const width = Math.round(picture.width * scale);
  const height = Math.round(picture.height * scale);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const density = window.devicePixelRatio || 1;
    canvas.width = width * density;
    canvas.height = height * density;
    context.imageSmoothingQuality = "high";
    context.drawImage(picture.canvas, 0, 0, canvas.width, canvas.height);
    context.scale(density, density);
    draw?.(context, width, height);
  }, [picture, width, height, draw]);

  return (
    <span className="flex justify-center items-center" style={{ height: STAGE }}>
      <canvas ref={ref} role="img" aria-label={alt} className="rounded-[3px]" style={{ width, height }} />
    </span>
  );
}

function FileTrace({ algorithm, original, candidate }: TracePanelProps) {
  const same = distance(algorithm, original.digest, candidate.digest) === 0;
  return (
    <>
      <Explanation algorithm={algorithm}>
        <p className="text-zinc-100">
          {same
            ? "The two files are identical, byte for byte."
            : "The files are not identical. How many bits differ says nothing about how alike the pictures look."}
        </p>
      </Explanation>
      <Stages labels={["Picture", "File size", "SHA-256"]}>
        {[
          { label: "Original", picture: original },
          { label: "Candidate", picture: candidate },
        ].map(({ label, picture }) => (
          <FileRow key={label} label={label} picture={picture} />
        ))}
      </Stages>
    </>
  );
}

function FileRow({ label, picture }: { label: string; picture: Picture }) {
  return (
    <>
      <RowLabel>{label}</RowLabel>
      <Thumbnail picture={picture} alt={`${label}: ${picture.name}`} />
      <span className="font-mono tabular-nums text-xs text-zinc-200 pr-4">
        {picture.byteSize.toLocaleString("en-US")} bytes
      </span>
      <span className="font-mono text-sm leading-relaxed text-zinc-200">
        {bitsToHex(picture.digest)
          .match(/.{16}/g)
          ?.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
      </span>
    </>
  );
}

function ColorTrace({ algorithm, original, candidate, range }: TracePanelProps) {
  const a = original.averageColor;
  const b = candidate.averageColor;
  const value = distance(algorithm, Uint8Array.from(a), Uint8Array.from(b));
  return (
    <>
      <Explanation algorithm={algorithm}>
        <p className="text-zinc-100">
          {value === 0 ? "Both average to the same color." : `The two averages are ${value} apart.`}
        </p>
        {range && <p>{explainRange(algorithm, range)}</p>}
      </Explanation>
      <Stages labels={["Picture", "Average", "Red, green, blue"]}>
        {[
          { label: "Original", picture: original },
          { label: "Candidate", picture: candidate },
        ].map(({ label, picture }) => (
          <ColorRow key={label} label={label} picture={picture} />
        ))}
      </Stages>
    </>
  );
}

function ColorRow({ label, picture }: { label: string; picture: Picture }) {
  return (
    <>
      <RowLabel>{label}</RowLabel>
      <Thumbnail picture={picture} alt={`${label}: ${picture.name}`} />
      <span
        className="rounded-[3px] border border-white/10"
        style={{ width: STAGE, height: STAGE, background: `rgb(${picture.averageColor.join(" ")})` }}
      />
      <span className="flex flex-col gap-2 pl-2">
        {(["#eb6263", "#0aac23", "#338ced"] as const).map((color, i) => (
          <span key={color} className="flex items-center gap-2">
            <span className="w-40 h-2 rounded-[2px] bg-zinc-800 overflow-hidden">
              <span
                className="block h-full"
                style={{ width: `${(picture.averageColor[i] / 255) * 100}%`, background: color }}
              />
            </span>
            <span className="w-8 text-right font-mono tabular-nums text-xs text-zinc-200">
              {picture.averageColor[i]}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}

function GridTrace({
  algorithm,
  original,
  candidate,
  cutoff,
  range,
}: TracePanelProps & { algorithm: GridAlgorithm }) {
  const a = useMemo(() => algorithm.hash(original.gray), [algorithm, original]);
  const b = useMemo(() => algorithm.hash(candidate.gray), [algorithm, candidate]);
  const value = distance(algorithm, a.bits, b.bits);

  // Keep the chosen answer while the candidate changes, but not across methods.
  const [picked, setPicked] = useState<{ algorithm: string; index: number } | null>(null);
  const index = picked?.algorithm === algorithm.id ? picked.index : tellingAnswer(a, b);
  const select = useCallback(
    (next: number) => setPicked({ algorithm: algorithm.id, index: next }),
    [algorithm.id],
  );

  const turned = useMemo(() => {
    if (value <= cutoff) return null;
    const best = bestOrientation(algorithm, a.bits, candidate.gray);
    return best.distance <= cutoff ? best : null;
  }, [algorithm, a, candidate, cutoff, value]);

  const { side } = a;
  const x = index % side;
  const y = Math.floor(index / side);
  const waves = algorithm.kind === "waves";
  const size = waves ? a.sampled.width : 8;

  return (
    <>
      <Explanation algorithm={algorithm}>
        <p className="text-zinc-100">{explainBits(algorithm, a, b, value)}</p>
        {turned && (
          <p className="text-zinc-100">
            Matches when {turned.name}: distance {turned.distance}.
          </p>
        )}
        {range && <p>{explainRange(algorithm, range)}</p>}
        <dl className="mt-auto rounded-md bg-zinc-900 border border-zinc-800 p-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
          <dt className="text-amber-300">{waves ? "Wave" : "Square"}</dt>
          <dd className="text-zinc-200">
            {waves
              ? `${x + algorithm.firstWave} across, ${y + algorithm.firstWave} down`
              : `column ${x + 1}, row ${y + 1}`}
          </dd>
          <dt className="text-zinc-400">Original</dt>
          <dd className="text-zinc-200">{explainAnswer(algorithm, a, index)}</dd>
          <dt className="text-zinc-400">Candidate</dt>
          <dd className="text-zinc-200">{explainAnswer(algorithm, b, index)}</dd>
        </dl>
      </Explanation>
      <Stages
        labels={[
          "Picture",
          waves ? `${size}×${size} grays` : algorithm.span === 2 ? "9×8 grays" : "8×8 grays",
          ...(waves ? ["Wave strength"] : []),
          "Fingerprint",
          "Changed",
        ]}
      >
        <GridRow label="Original" picture={original} hash={a} other={b} {...{ algorithm, index, select }} />
        <GridRow label="Candidate" picture={candidate} hash={b} other={a} {...{ algorithm, index, select }} />
      </Stages>
    </>
  );
}

/** A wave pattern: amber where it expects light, black where it expects dark. */
function drawWave(across: number, down: number): HTMLCanvasElement {
  const size = 128;
  const { canvas, context } = createCanvas(size, size);
  const pixels = context.createImageData(size, size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const level =
        Math.cos((Math.PI * across * (column + 0.5)) / size) *
        Math.cos((Math.PI * down * (row + 0.5)) / size);
      const color = level > 0 ? [251, 191, 36] : [0, 0, 0];
      pixels.data.set([...color, Math.abs(level) * 110], (row * size + column) * 4);
    }
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

/** Blue below the line, orange above, on a log scale so faint answers still show. */
function gapColor(gap: number, strongest: number): string {
  const amount = Math.log1p(Math.abs(gap)) / Math.log1p(strongest);
  return gap > 0
    ? `color-mix(in oklab, #383838, #e76624 ${Math.round(amount * 100)}%)`
    : `color-mix(in oklab, #383838, #338ced ${Math.round(amount * 100)}%)`;
}

function GridRow({
  label,
  picture,
  hash,
  other,
  algorithm,
  index,
  select,
}: {
  label: string;
  picture: Picture;
  hash: BitHash;
  other: BitHash;
  algorithm: GridAlgorithm;
  index: number;
  select: (index: number) => void;
}) {
  const { side, sampled } = hash;
  const x = index % side;
  const y = Math.floor(index / side);

  const draw = useCallback(
    (context: CanvasRenderingContext2D, width: number, height: number) => {
      if (algorithm.kind === "waves") {
        const wave = drawWave(x + algorithm.firstWave, y + algorithm.firstWave);
        context.drawImage(wave, 0, 0, width, height);
        return;
      }
      const columns = algorithm.span === 2 ? 9 : 8;
      context.strokeStyle = "#fbbf24";
      context.lineWidth = 2;
      context.strokeRect(
        (x * width) / columns,
        (y * height) / 8,
        (algorithm.span * width) / columns,
        height / 8,
      );
    },
    [algorithm, x, y],
  );

  const paintSampled = useCallback(
    (column: number, row: number) => {
      const level = Math.round(sampled.data[row * sampled.width + column]);
      return `rgb(${level} ${level} ${level})`;
    },
    [sampled],
  );
  const strongest = useMemo(
    () => hash.values.reduce((most, v, i) => Math.max(most, Math.abs(v - hash.against[i])), 0),
    [hash],
  );
  const paintStrength = useCallback(
    (column: number, row: number) => {
      const i = row * side + column;
      return gapColor(hash.values[i] - hash.against[i], strongest);
    },
    [hash, side, strongest],
  );
  const paintBits = useCallback(
    (column: number, row: number) => (hash.bits[row * side + column] ? BIT_ON : BIT_OFF),
    [hash, side],
  );
  const paintChanged = useCallback(
    (column: number, row: number) => {
      const i = row * side + column;
      return hash.bits[i] === other.bits[i] ? BIT_SAME : BIT_FLIPPED;
    },
    [hash, other, side],
  );

  const answers = { columns: side, rows: side, size: STAGE, ruled: true, selected: index, onSelect: select };
  return (
    <>
      <RowLabel>{label}</RowLabel>
      <Thumbnail picture={picture} alt={`${label}: ${picture.name}`} draw={draw} />
      <Pixels
        columns={sampled.width}
        rows={sampled.height}
        size={STAGE}
        paint={paintSampled}
        label={`${label}, shrunk`}
      />
      {algorithm.kind === "waves" && (
        <Pixels {...answers} paint={paintStrength} label={`${label}, wave strength`} />
      )}
      <Pixels {...answers} paint={paintBits} label={`${label}, fingerprint`} />
      {label === "Original" ? (
        <span className="row-span-2 self-center">
          <Pixels {...answers} paint={paintChanged} label="Changed answers" />
        </span>
      ) : null}
    </>
  );
}

function LearnedTrace({
  algorithm,
  original,
  candidate,
  learned,
  range,
}: TracePanelProps & { algorithm: LearnedAlgorithm }) {
  const { original: a, candidate: b } = learned;
  return (
    <>
      <Explanation algorithm={algorithm}>
        {a && b ? (
          <>
            <p className="text-zinc-100">
              {explainCount(algorithm, distance(algorithm, a.bits, b.bits))}
            </p>
            {range && <p>{explainRange(algorithm, range)}</p>}
          </>
        ) : (
          <ModelLoader />
        )}
      </Explanation>
      {a && b && (
        <Stages
          labels={[
            "Picture",
            `${DINO_SIDE}×${DINO_SIDE} squashed`,
            "Feature scores",
            "Fingerprint",
            "Changed",
          ]}
        >
          <LearnedRow label="Original" picture={original} hash={a} other={b} algorithm={algorithm} />
          <LearnedRow label="Candidate" picture={candidate} hash={b} other={a} algorithm={algorithm} />
        </Stages>
      )}
    </>
  );
}

/** The square picture the model was given. */
function ModelInput({ input, label }: { input: HTMLCanvasElement; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const side = Math.round(STAGE * (window.devicePixelRatio || 1));
    canvas.width = side;
    canvas.height = side;
    context.imageSmoothingQuality = "high";
    context.drawImage(input, 0, 0, side, side);
  }, [input]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className="rounded-[3px]"
      style={{ width: STAGE, height: STAGE }}
    />
  );
}

function LearnedRow({
  label,
  picture,
  hash,
  other,
  algorithm,
}: {
  label: string;
  picture: Picture;
  hash: LearnedHash;
  other: LearnedHash;
  algorithm: LearnedAlgorithm;
}) {
  const columns = columnsOf(algorithm);
  const strongest = useMemo(
    () => hash.values.reduce((most, value) => Math.max(most, Math.abs(value)), 0),
    [hash],
  );
  const paintScores = useCallback(
    (column: number, row: number) => gapColor(hash.values[row * columns + column], strongest),
    [hash, columns, strongest],
  );
  const paintBits = useCallback(
    (column: number, row: number) => (hash.bits[row * columns + column] ? BIT_ON : BIT_OFF),
    [hash, columns],
  );
  const paintChanged = useCallback(
    (column: number, row: number) => {
      const i = row * columns + column;
      return hash.bits[i] === other.bits[i] ? BIT_SAME : BIT_FLIPPED;
    },
    [hash, other, columns],
  );

  const answers = { columns, rows: algorithm.size / columns, size: STAGE, ruled: true };
  return (
    <>
      <RowLabel>{label}</RowLabel>
      <Thumbnail picture={picture} alt={`${label}: ${picture.name}`} />
      <ModelInput input={hash.input} label={`${label}, squashed`} />
      <Pixels {...answers} paint={paintScores} label={`${label}, feature scores`} />
      <Pixels {...answers} paint={paintBits} label={`${label}, fingerprint`} />
      {label === "Original" ? (
        <span className="row-span-2 self-center">
          <Pixels {...answers} paint={paintChanged} label="Changed answers" />
        </span>
      ) : null}
    </>
  );
}
