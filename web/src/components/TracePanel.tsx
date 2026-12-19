"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { bestOrientation, columnsOf, type Algorithm, type GridAlgorithm } from "@/lib/algorithms";
import { explainAnswer, tellingAnswer, whereChanged } from "@/lib/explain";
import { bitsToHex, type BitHash } from "@/lib/hash/bits";
import { DINO_SIDE } from "@/lib/hash/dino";
import type { LearnedHash } from "@/lib/model";
import { createCanvas, type Picture } from "@/lib/picture";
import { ModelLoader } from "./ModelLoader";
import { BIT_FLIPPED, BIT_OFF, BIT_ON, BIT_SAME, Pixels } from "./Pixels";
import { Verdict } from "./Verdict";
import styles from "./TracePanel.module.css";

interface Pair {
  original: Picture;
  candidate: Picture;
}

interface TracePanelProps extends Pair {
  algorithm: Algorithm;
  learned: { original: LearnedHash | null; candidate: LearnedHash | null };
  value: number | null;
  cutoff: number;
  range?: [number, number];
}

export function TracePanel(props: TracePanelProps) {
  const { algorithm, original, candidate, learned, value } = props;
  const pair = { original, candidate };
  return (
    <section className={styles.panel} aria-label={algorithm.name}>
      <div className="flex items-center flex-wrap gap-x-5 gap-y-2">
        <h2 className="text-[28px] leading-tight font-semibold tracking-tight">{algorithm.name}</h2>
        {value === null ? <ModelLoader /> : <Verdict matches={value <= props.cutoff} />}
      </div>
      {value !== null && (
        <Result algorithm={algorithm} cutoff={props.cutoff} range={props.range} value={value} />
      )}
      {algorithm.kind === "file" && <FileTrace {...pair} />}
      {algorithm.kind === "color" && <ColorTrace {...pair} />}
      {(algorithm.kind === "areas" || algorithm.kind === "waves") && value !== null && (
        <GridTrace {...pair} algorithm={algorithm} value={value} cutoff={props.cutoff} />
      )}
      {algorithm.kind === "learned" && learned.original && learned.candidate && (
        <LearnedTrace {...pair} a={learned.original} b={learned.candidate} algorithm={algorithm} />
      )}
    </section>
  );
}

function Result({
  algorithm,
  value,
  cutoff,
  range,
}: Pick<TracePanelProps, "algorithm" | "cutoff" | "range"> & { value: number }) {
  const at = (v: number) => `${(v / algorithm.size) * 100}%`;
  const ticks =
    algorithm.size === 441
      ? [0, 100, 200, 300, 441]
      : Array.from({ length: 5 }, (_, i) => (i * algorithm.size) / 4);

  if (algorithm.kind === "file") {
    return (
      <p className="mt-3 text-sm text-zinc-300">
        {value === 0
          ? "The file fingerprints are identical."
          : `${value} of 256 bits differ. Even a one-byte edit can change half the bits.`}
      </p>
    );
  }

  return (
    <div className="mt-4 pb-5 border-b border-zinc-800">
      <div className="flex flex-wrap items-baseline gap-x-7 gap-y-1 text-[13px] text-zinc-300">
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-zinc-100" />
          Distance
          <strong className="font-mono text-base text-zinc-100">{value}</strong>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-0.5 h-4 bg-amber-400" />
          Match cutoff
          <strong className="font-mono text-base text-zinc-100">{cutoff}</strong>
        </span>
        {range && (
          <span className="flex items-center gap-2">
            <span className="w-4 h-2.5 bg-zinc-600" />
            Unrelated library pairs (middle 90%)
            <strong className="font-mono text-sm text-zinc-100">
              {range[0]}–{range[1]}
            </strong>
          </span>
        )}
      </div>
      <div aria-hidden="true" className="relative mx-2 mt-2 h-10 text-xs font-mono text-zinc-400">
        <div className="absolute inset-x-0 top-3 h-px bg-zinc-600" />
        {range && (
          <div
            className="absolute top-1.5 h-3 bg-zinc-600"
            style={{ left: at(range[0]), width: at(range[1] - range[0]) }}
          />
        )}
        {ticks.map((n) => (
          <span
            key={n}
            style={{ left: at(n) }}
            className="absolute top-2 -translate-x-1/2 flex flex-col items-center gap-1.5"
          >
            <span className="h-2 w-px bg-zinc-400" />
            {n}
          </span>
        ))}
        <span
          className="absolute w-0.5 h-6 -translate-x-1/2 bg-amber-400"
          style={{ left: at(cutoff) }}
        />
        <span
          className="absolute top-1.5 -translate-x-1/2 size-3 rounded-full bg-zinc-100 ring-2 ring-zinc-950"
          style={{ left: at(value) }}
        />
      </div>
    </div>
  );
}

const StageSize = createContext(150);
const labels = ["Original", "Candidate"];

function Stage({
  title,
  legend,
  children,
}: {
  title: ReactNode;
  legend?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.stage}>
      <h3 className={styles.heading}>
        {title}
        {legend && <span className={styles.key}>{legend}</span>}
      </h3>
      {children}
    </section>
  );
}

type Overlay = (context: CanvasRenderingContext2D, width: number, height: number) => void;

function Stages({
  original,
  candidate,
  draw,
  wave,
  children,
}: Pair & { draw?: Overlay; wave?: boolean; children: ReactNode }) {
  const [overlay, setOverlay] = useState(false);
  const cell = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(150);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(Math.floor(entry.contentRect.width)));
    observer.observe(cell.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <StageSize.Provider value={size}>
      <div className={styles.pairLabel}>
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className={styles.stages}>
        <Stage
          title={
            wave ? (
              <button
                type="button"
                role="switch"
                aria-checked={overlay}
                className="flex items-center gap-2"
                onClick={() => setOverlay(!overlay)}
              >
                <span
                  className={`flex w-7 p-0.5 rounded-full ${overlay ? "justify-end bg-amber-400" : "bg-zinc-600"}`}
                >
                  <span
                    className={`size-3 rounded-full ${overlay ? "bg-zinc-950" : "bg-zinc-100"}`}
                  />
                </span>
                Wave overlay
              </button>
            ) : (
              "Pictures"
            )
          }
          legend={
            wave &&
            overlay && (
              <>
                <Swatch color="#fbbf24" />
                Light <Swatch color="#000" />
                Dark
              </>
            )
          }
        >
          {[original, candidate].map((picture, i) => (
            <div className={styles.picture} key={labels[i]} ref={i === 0 ? cell : undefined}>
              <span>{labels[i]}</span>
              <Thumbnail
                picture={picture}
                alt={`${labels[i]}: ${picture.name}`}
                draw={wave && !overlay ? undefined : draw}
              />
            </div>
          ))}
        </Stage>
        {children}
      </div>
    </StageSize.Provider>
  );
}

function FileTrace(pair: Pair) {
  return (
    <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-6 border-t border-zinc-800 pt-5">
      {[pair.original, pair.candidate].map((picture, i) => (
        <section key={i}>
          <h3 className="text-sm font-semibold">{labels[i]}</h3>
          <div className="bg-zinc-900 my-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="w-full h-[min(57cqw,380px)] object-contain"
              src={picture.url}
              alt={picture.name}
            />
          </div>
          <p className="font-mono text-zinc-400 text-xs mb-2">
            {picture.byteSize.toLocaleString("en-US")} bytes
          </p>
          <code className="block text-[13px] sm:text-base break-all max-w-[32ch]">
            {bitsToHex(picture.digest)
              .match(/.{16}/g)
              ?.map((line, n) => (
                <span key={n} className="inline-block">
                  {line}
                </span>
              ))}
          </code>
        </section>
      ))}
    </div>
  );
}

function ColorTrace(pair: Pair) {
  const pictures = [pair.original, pair.candidate];
  return (
    <Stages {...pair}>
      <Stage title="Average color">
        {pictures.map((picture, i) => (
          <span
            key={i}
            className="aspect-square rounded-sm border border-white/10"
            style={{ background: `rgb(${picture.averageColor.join(" ")})` }}
          />
        ))}
      </Stage>
      <Stage title="Channels" legend="0–255">
        {pictures.map((picture, i) => (
          <div className="flex flex-col gap-3 text-xs" key={i}>
            {["Red", "Green", "Blue"].map((name, j) => (
              <div key={name} className="grid grid-cols-[34px_1fr_24px] items-center gap-2">
                {name}
                <span className="h-2 bg-zinc-800">
                  <span
                    className="block h-full"
                    style={{
                      width: `${(picture.averageColor[j] / 255) * 100}%`,
                      background: ["#eb6263", "#0aac23", "#338ced"][j],
                    }}
                  />
                </span>
                <span className="font-mono text-right">{picture.averageColor[j]}</span>
              </div>
            ))}
          </div>
        ))}
      </Stage>
    </Stages>
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <span className="size-3 rounded-xs border border-white/15" style={{ background: color }} />
  );
}

function StrengthKey({ center }: { center: string }) {
  return (
    <span className="flex flex-col gap-1 w-full min-w-[118px]">
      <span
        className="h-2"
        style={{ background: "linear-gradient(90deg in oklab, #338ced, #383838, #e76624)" }}
      />
      <span className="flex justify-between gap-1">
        <span>Below</span>
        <span>{center}</span>
        <span>Above</span>
      </span>
    </span>
  );
}

type Scores = Pick<LearnedHash, "bits" | "values"> & { against?: Float32Array };

function Fingerprints({
  algorithm,
  a,
  b,
  index,
  select,
}: {
  algorithm: Algorithm;
  a: Scores;
  b: Scores;
  index: number;
  select: (index: number) => void;
}) {
  const size = useContext(StageSize);
  const columns = columnsOf(algorithm);
  const grid = {
    columns,
    rows: algorithm.size / columns,
    size,
    ruled: true,
    selected: index,
    onSelect: select,
  };
  const offset = (hash: Scores, i: number) => hash.values[i] - (hash.against?.[i] ?? 0);
  // One scale for both pictures, so identical colors mean identical offsets.
  const strongest = [a, b].reduce(
    (max, hash) =>
      hash.values.reduce((most, _, i) => Math.max(most, Math.abs(offset(hash, i))), max),
    0,
  );
  return (
    <>
      {(algorithm.kind === "waves" || algorithm.kind === "learned") && (
        <Stage
          title={algorithm.kind === "waves" ? "Wave strength" : "Feature scores"}
          legend={<StrengthKey center={algorithm.kind === "waves" ? "Median" : "Zero"} />}
        >
          {[a, b].map((hash, i) => (
            <Pixels
              key={i}
              {...grid}
              label={`${labels[i]}, ${algorithm.kind === "waves" ? "wave strength" : "feature scores"}`}
              paint={(x, y) => gapColor(offset(hash, y * columns + x), strongest)}
            />
          ))}
        </Stage>
      )}
      <Stage
        title="Fingerprint"
        legend={
          <>
            <Swatch color={BIT_ON} />1 <Swatch color={BIT_OFF} />0
          </>
        }
      >
        {[a, b].map((hash, i) => (
          <Pixels
            key={i}
            {...grid}
            label={`${labels[i]}, fingerprint`}
            paint={(x, y) => (hash.bits[y * columns + x] ? BIT_ON : BIT_OFF)}
          />
        ))}
      </Stage>
      <Stage
        title="Bit comparison"
        legend={
          <>
            <Swatch color={BIT_FLIPPED} />
            Different <Swatch color={BIT_SAME} />
            Same
          </>
        }
      >
        <div className={styles.difference}>
          <Pixels
            {...grid}
            label="Bit differences"
            paint={(x, y) =>
              a.bits[y * columns + x] === b.bits[y * columns + x] ? BIT_SAME : BIT_FLIPPED
            }
          />
        </div>
      </Stage>
    </>
  );
}

function Sample({ sampled, label }: { sampled: BitHash["sampled"]; label: string }) {
  const size = useContext(StageSize);
  return (
    <Pixels
      columns={sampled.width}
      rows={sampled.height}
      size={size}
      label={label}
      paint={(x, y) => {
        const v = Math.round(sampled.data[y * sampled.width + x]);
        return `rgb(${v} ${v} ${v})`;
      }}
    />
  );
}

function Selection({ title, values }: { title: string; values: string[] }) {
  return (
    <div className="mt-6 pt-4 border-t border-zinc-800 flex flex-wrap items-center gap-y-2 gap-x-7 text-[13px]">
      <span className="inline-flex items-center gap-2 font-medium">
        <span className="size-3 border-2 border-amber-400" />
        {title}
      </span>
      {values.map((value, i) => (
        <span key={i} className="text-zinc-200">
          <span className="mr-2 text-zinc-400">{labels[i]}</span>
          {value}
        </span>
      ))}
    </div>
  );
}

function GridTrace({
  algorithm,
  original,
  candidate,
  value,
  cutoff,
}: Pair & {
  algorithm: GridAlgorithm;
  value: number;
  cutoff: number;
}) {
  const a = useMemo(() => algorithm.hash(original.gray), [algorithm, original]);
  const b = useMemo(() => algorithm.hash(candidate.gray), [algorithm, candidate]);
  const [picked, select] = useState<number | null>(null);
  const index = picked ?? tellingAnswer(a, b);
  const turned = useMemo(() => {
    if (value <= cutoff) return null;
    const best = bestOrientation(algorithm, a.bits, candidate.gray);
    return best.distance <= cutoff ? best : null;
  }, [algorithm, a, candidate, cutoff, value]);
  const where = value > 0 ? whereChanged(algorithm, a, b) : null;
  const x = index % a.side;
  const y = Math.floor(index / a.side);
  const waves = algorithm.kind === "waves";
  const { width, height } = a.sampled;

  const draw: Overlay = (context, w, h) => {
    if (waves) {
      context.drawImage(drawWave(x + algorithm.firstWave, y + algorithm.firstWave), 0, 0, w, h);
    } else {
      context.strokeStyle = "#fbbf24";
      context.lineWidth = 2;
      context.strokeRect(
        (x * w) / width,
        (y * h) / height,
        (algorithm.span * w) / width,
        h / height,
      );
    }
  };

  return (
    <>
      <Stages original={original} candidate={candidate} draw={draw} wave={waves}>
        <Stage
          title={`${width}×${height} grayscale`}
          legend={`${algorithm.name} stretches the picture to fit.`}
        >
          <Sample sampled={a.sampled} label="Original, grayscale" />
          <Sample sampled={b.sampled} label="Candidate, grayscale" />
        </Stage>
        <Fingerprints {...{ algorithm, a, b, index, select }} />
      </Stages>
      <Selection
        title={
          waves
            ? `Selected wave, ${x + algorithm.firstWave} across, ${y + algorithm.firstWave} down`
            : `Selected bit, column ${x + 1}, row ${y + 1}`
        }
        values={[a, b].map((hash) => explainAnswer(algorithm, hash, index))}
      />
      {(where || turned) && (
        <p className="mt-3 text-[13px] text-zinc-300">
          {where} {turned && `Matches when ${turned.name} at distance ${turned.distance}.`}
        </p>
      )}
    </>
  );
}

function LearnedTrace({
  algorithm,
  original,
  candidate,
  a,
  b,
}: Pair & {
  algorithm: Algorithm;
  a: LearnedHash;
  b: LearnedHash;
}) {
  const [picked, select] = useState<number | null>(null);
  const firstChange = a.bits.findIndex((bit, i) => bit !== b.bits[i]);
  const index = picked ?? Math.max(firstChange, 0);
  return (
    <>
      <Stages original={original} candidate={candidate}>
        <Stage
          title={`${DINO_SIDE}×${DINO_SIDE} input`}
          legend={`${algorithm.name} stretches the picture to fit.`}
        >
          <ModelInput input={a.input} label="Original, model input" />
          <ModelInput input={b.input} label="Candidate, model input" />
        </Stage>
        <Fingerprints {...{ algorithm, a, b, index, select }} />
      </Stages>
      <Selection
        title={`Selected feature ${index + 1}`}
        values={[a, b].map((hash) => `${hash.values[index].toFixed(3)} → ${hash.bits[index]}`)}
      />
    </>
  );
}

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
  const scale = Math.min(size / picture.width, size / picture.height);
  const width = Math.max(1, Math.round(picture.width * scale));
  const height = Math.max(1, Math.round(picture.height * scale));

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
      <canvas
        ref={ref}
        role="img"
        aria-label={alt}
        className="rounded-[3px]"
        style={{ width, height }}
      />
    </span>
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
  const amount = strongest ? Math.log1p(Math.abs(gap)) / Math.log1p(strongest) : 0;
  return gap > 0
    ? `color-mix(in oklab, #383838, #e76624 ${Math.round(amount * 100)}%)`
    : `color-mix(in oklab, #383838, #338ced ${Math.round(amount * 100)}%)`;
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
