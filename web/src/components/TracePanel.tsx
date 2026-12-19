"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  bestOrientation,
  columnsOf,
  type Algorithm,
  type GridAlgorithm,
  type LearnedAlgorithm,
} from "@/lib/algorithms";
import { explainAnswer, tellingAnswer, whereChanged } from "@/lib/explain";
import { bitsToHex, type BitHash } from "@/lib/hash/bits";
import { DINO_SIDE } from "@/lib/hash/dino";
import type { LearnedHash } from "@/lib/model";
import { createCanvas, type Picture } from "@/lib/picture";
import { ModelLoader } from "./ModelLoader";
import { BIT_FLIPPED, BIT_OFF, BIT_ON, BIT_SAME, Pixels } from "./Pixels";
import { Verdict } from "./Verdict";

const ROW_LABEL = 56;
const GAP = 12;
/** The picture column is a little wider than the square stages, for landscape pictures. */
const PICTURE_RATIO = 1.13;

/** The side of one square stage in pixels, as large as the panel's width allows. */
const StageSize = createContext(124);

function useStageSize(squares: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const room = width - ROW_LABEL - GAP * (squares + 1);
  const size = Math.round(Math.min(200, Math.max(96, room / (squares + PICTURE_RATIO))));
  return { ref, size };
}

interface Pair {
  algorithm: Algorithm;
  original: Picture;
  candidate: Picture;
}

interface TracePanelProps extends Pair {
  /** DINOHash's answers for both pictures, once its model has given them. */
  learned: { original: LearnedHash | null; candidate: LearnedHash | null };
  /** The distance between the two pictures, or null until this method has hashed both. */
  value: number | null;
  cutoff: number;
  range?: [number, number];
}

/** One method opened up: its verdict, then every step from picture to fingerprint. */
export function TracePanel({
  algorithm,
  original,
  candidate,
  learned,
  value,
  cutoff,
  range,
}: TracePanelProps) {
  const wide = algorithm.kind === "waves" || algorithm.kind === "learned";
  const { ref, size } = useStageSize(wide ? 4 : 3);
  const pair = { original, candidate };

  return (
    <section className="flex-1 rounded-md bg-zinc-950 border border-zinc-800/90 p-4 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <h2 className="text-xl font-semibold text-zinc-100">{algorithm.name}</h2>
        {value === null ? (
          <ModelLoader />
        ) : (
          <Result algorithm={algorithm} value={value} cutoff={cutoff} range={range} />
        )}
      </div>
      <div ref={ref} className="min-w-0 flex flex-col gap-3">
        <StageSize.Provider value={size}>
          {algorithm.kind === "file" && <FileTrace {...pair} algorithm={algorithm} same={value === 0} />}
          {algorithm.kind === "color" && <ColorTrace {...pair} algorithm={algorithm} />}
          {(algorithm.kind === "areas" || algorithm.kind === "waves") && value !== null && (
            <GridTrace {...pair} algorithm={algorithm} value={value} cutoff={cutoff} />
          )}
          {algorithm.kind === "learned" && learned.original && learned.candidate && (
            <LearnedTrace
              {...pair}
              algorithm={algorithm}
              a={learned.original}
              b={learned.candidate}
            />
          )}
        </StageSize.Provider>
      </div>
    </section>
  );
}

function Stat({ label, mark, children }: { label: string; mark: ReactNode; children: ReactNode }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-[11px] text-zinc-400">
        {mark}
        {label}
      </dt>
      <dd className="font-mono tabular-nums text-sm text-zinc-100">{children}</dd>
    </div>
  );
}

/** The verdict and the three numbers behind it, each keyed to its mark on the scale. */
function Result({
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
    <>
      <Verdict matches={value <= cutoff} />
      <dl className="flex gap-x-5">
        <Stat label="Distance" mark={<span className="w-2.5 h-2.5 rounded-full bg-zinc-100" />}>
          {value}
          <span className="text-[11px] text-zinc-500"> / {algorithm.size}</span>
        </Stat>
        <Stat label="Cutoff" mark={<span className="w-0.5 h-3 bg-amber-400" />}>
          {cutoff}
        </Stat>
        {range && (
          <Stat
            label="Unrelated pictures"
            mark={<span className="w-4 h-2.5 rounded-[2px] bg-zinc-700/70" />}
          >
            {range[0]} to {range[1]}
          </Stat>
        )}
      </dl>
      <span className="relative block h-9 flex-1 min-w-[180px] max-w-[520px]" aria-hidden="true">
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
    </>
  );
}

function Stages({ labels, children }: { labels: string[]; children: ReactNode }) {
  const size = useContext(StageSize);
  return (
    <div className="overflow-x-auto min-w-0">
      <div
        className="grid gap-x-3 gap-y-2 items-center w-max"
        style={{
          gridTemplateColumns: `${ROW_LABEL}px ${Math.round(size * PICTURE_RATIO)}px repeat(${labels.length - 1}, auto)`,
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
  const size = useContext(StageSize);
  const scale = Math.min((size * PICTURE_RATIO) / picture.width, size / picture.height);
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
    <span className="flex justify-center items-center" style={{ height: size }}>
      <canvas ref={ref} role="img" aria-label={alt} className="rounded-[3px]" style={{ width, height }} />
    </span>
  );
}

const rows = ({ original, candidate }: Pair) => [
  { label: "Original", picture: original },
  { label: "Candidate", picture: candidate },
];

function FileTrace({ same, ...pair }: Pair & { same: boolean }) {
  return (
    <>
      {!same && (
        <p className="text-[13px] text-zinc-200">
          How many bits differ says nothing about how alike the pictures look.
        </p>
      )}
      <Stages labels={["Picture", "File size", "SHA-256"]}>
        {rows(pair).map(({ label, picture }) => (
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

function ColorTrace(pair: Pair) {
  return (
    <Stages labels={["Picture", "Average", "Red, green, blue"]}>
      {rows(pair).map(({ label, picture }) => (
        <ColorRow key={label} label={label} picture={picture} />
      ))}
    </Stages>
  );
}

function ColorRow({ label, picture }: { label: string; picture: Picture }) {
  const size = useContext(StageSize);
  return (
    <>
      <RowLabel>{label}</RowLabel>
      <Thumbnail picture={picture} alt={`${label}: ${picture.name}`} />
      <span
        className="rounded-[3px] border border-white/10"
        style={{ width: size, height: size, background: `rgb(${picture.averageColor.join(" ")})` }}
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
  value,
  cutoff,
}: Pair & { algorithm: GridAlgorithm; value: number; cutoff: number }) {
  const a = useMemo(() => algorithm.hash(original.gray), [algorithm, original]);
  const b = useMemo(() => algorithm.hash(candidate.gray), [algorithm, candidate]);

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
  const where = value > 0 ? whereChanged(algorithm, a, b) : null;

  const { side } = a;
  const x = index % side;
  const y = Math.floor(index / side);
  const waves = algorithm.kind === "waves";
  const size = waves ? a.sampled.width : 8;

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <dl className="rounded-md bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 flex flex-wrap gap-x-5 gap-y-0.5 text-xs">
          <div className="flex gap-x-2">
            <dt className="text-amber-300">{waves ? "Wave" : "Square"}</dt>
            <dd className="text-zinc-200">
              {waves
                ? `${x + algorithm.firstWave} across, ${y + algorithm.firstWave} down`
                : `column ${x + 1}, row ${y + 1}`}
            </dd>
          </div>
          <div className="flex gap-x-2">
            <dt className="text-zinc-400">Original</dt>
            <dd className="text-zinc-200">{explainAnswer(algorithm, a, index)}</dd>
          </div>
          <div className="flex gap-x-2">
            <dt className="text-zinc-400">Candidate</dt>
            <dd className="text-zinc-200">{explainAnswer(algorithm, b, index)}</dd>
          </div>
        </dl>
        {(where || turned) && (
          <p className="text-[13px] text-zinc-200">
            {[where, turned && `Matches when ${turned.name}: distance ${turned.distance}.`]
              .filter(Boolean)
              .join(" ")}
          </p>
        )}
      </div>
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
  const stage = useContext(StageSize);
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

  const answers = { columns: side, rows: side, size: stage, ruled: true, selected: index, onSelect: select };
  return (
    <>
      <RowLabel>{label}</RowLabel>
      <Thumbnail picture={picture} alt={`${label}: ${picture.name}`} draw={draw} />
      <Pixels
        columns={sampled.width}
        rows={sampled.height}
        size={stage}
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
  a,
  b,
}: Pair & { algorithm: LearnedAlgorithm; a: LearnedHash; b: LearnedHash }) {
  return (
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
  );
}

/** The square picture the model was given. */
function ModelInput({ input, label }: { input: HTMLCanvasElement; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = useContext(StageSize);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const side = Math.round(size * (window.devicePixelRatio || 1));
    canvas.width = side;
    canvas.height = side;
    context.imageSmoothingQuality = "high";
    context.drawImage(input, 0, 0, side, side);
  }, [input, size]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className="rounded-[3px]"
      style={{ width: size, height: size }}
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
  const size = useContext(StageSize);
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

  const answers = { columns, rows: algorithm.size / columns, size, ruled: true };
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
