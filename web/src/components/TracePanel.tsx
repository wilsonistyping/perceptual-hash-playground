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
import { bestOrientation, type Algorithm, type GridAlgorithm } from "@/lib/algorithms";
import { explainAnswer, tellingAnswer, whereChanged } from "@/lib/explain";
import type { BitHash } from "@/lib/hash/bits";
import { createCanvas, type Picture } from "@/lib/picture";
import { BIT_FLIPPED, BIT_OFF, BIT_ON, BIT_SAME, Pixels } from "./Pixels";
import styles from "./TracePanel.module.css";

interface Pair {
  original: Picture;
  candidate: Picture;
}

interface TracePanelProps extends Pair {
  algorithm: Algorithm;
  value: number;
  cutoff: number;
  range?: [number, number];
}

export function TracePanel(props: TracePanelProps) {
  const { algorithm, original, candidate, value } = props;
  const pair = { original, candidate };
  return (
    <section className={styles.panel} aria-label={algorithm.name}>
      <Result algorithm={algorithm} cutoff={props.cutoff} range={props.range} value={value} />
      {algorithm.kind === "file" && <FileTrace {...pair} />}
      {algorithm.kind === "color" && <ColorTrace {...pair} />}
      {(algorithm.kind === "areas" || algorithm.kind === "waves") && (
        <GridTrace {...pair} algorithm={algorithm} value={value} cutoff={props.cutoff} />
      )}
    </section>
  );
}

function Result({
  algorithm,
  value,
  cutoff,
  range,
}: Pick<TracePanelProps, "algorithm" | "cutoff" | "range" | "value">) {
  const matches = value <= cutoff;
  return (
    <header className={styles.result}>
      <h2 className="text-xl leading-tight font-semibold tracking-tight">{algorithm.name}</h2>
      <span className={matches ? "text-green-400" : "text-bad"}>
        {matches ? "Match" : "No match"}
      </span>
      <dl className={styles.stats}>
        {algorithm.kind !== "color" && (
          <div>
            <dt>Matching bits</dt>
            <dd>{algorithm.size - value}/{algorithm.size}</dd>
          </div>
        )}
        <div>
          <dt>{algorithm.kind === "color" ? "RGB distance" : "Distance"}</dt>
          <dd>{value}{algorithm.kind === "color" && `/${algorithm.size}`}</dd>
        </div>
        <div>
          <dt>Cutoff</dt>
          <dd>{cutoff}</dd>
        </div>
        {range && (
          <div>
            <dt>Unrelated pairs (middle 90%)</dt>
            <dd>{range[0]}–{range[1]}</dd>
          </div>
        )}
      </dl>
    </header>
  );
}

const StageSize = createContext(150);
const labels = ["Picture 1", "Picture 2"];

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
  file,
  children,
}: Pair & { draw?: Overlay; wave?: boolean; file?: boolean; children: ReactNode }) {
  const [overlay, setOverlay] = useState(false);
  const cell = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(150);
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      setSize(Math.floor(Math.min(contentRect.width, contentRect.height)));
    });
    observer.observe(cell.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <StageSize.Provider value={size}>
      <div className={styles.pairLabel}>
        {labels.map((label, i) => (
          <span key={label}>
            {label}
            {file && <small className="ml-2 text-zinc-400">{[original, candidate][i].byteSize.toLocaleString("en-US")} bytes</small>}
          </span>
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
              <span style={{ bottom: `calc(50% + ${size / 2}px)` }}>
                {labels[i]}
                {file && <small>{picture.byteSize.toLocaleString("en-US")} bytes</small>}
              </span>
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

function FileTrace({ original, candidate }: Pair) {
  const a = original.digest;
  const b = candidate.digest;
  const [picked, select] = useState<number | null>(null);
  const index = picked ?? Math.max(0, a.findIndex((bit, i) => bit !== b[i]));
  return (
    <>
      <Stages original={original} candidate={candidate} file>
        <Fingerprints {...{ a, b, index, select }} />
      </Stages>
      <Selection title={`Bit ${index + 1}`} values={[String(a[index]), String(b[index])]} />
    </>
  );
}

function ColorTrace({ original, candidate }: Pair) {
  return (
    <div className={styles.colors}>
      {[original, candidate].map((picture, i) => (
        <section key={i}>
          <h3 className="text-sm font-semibold">{labels[i]}</h3>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={picture.url} alt={picture.name} />
          <div
            className={styles.colorSample}
            style={{ background: `rgb(${picture.averageColor.join(" ")})` }}
          />
          <dl className={styles.channels}>
            {["Red", "Green", "Blue"].map((channel, j) => (
              <div key={channel}>
                <dt>{channel}</dt>
                <dd>{picture.averageColor[j]}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <span className="size-3 rounded-xs border border-white/15" style={{ background: color }} />
  );
}

function Strengths({ a, b, index, select }: {
  a: BitHash;
  b: BitHash;
  index: number;
  select: (index: number) => void;
}) {
  const size = useContext(StageSize);
  const offset = (hash: BitHash, i: number) => hash.values[i] - hash.against[i];
  const strongest = [a, b].reduce(
    (max, hash) =>
      hash.values.reduce((most, _, i) => Math.max(most, Math.abs(offset(hash, i))), max),
    0,
  );
  return (
    <Stage title="Wave strength" legend={<StrengthKey />}>
      {[a, b].map((hash, i) => (
        <Pixels
          key={i}
          columns={hash.side}
          rows={hash.side}
          size={size}
          ruled
          selected={index}
          onSelect={select}
          label={`${labels[i]}, wave strength`}
          paint={(x, y) => gapColor(offset(hash, y * hash.side + x), strongest)}
        />
      ))}
    </Stage>
  );
}

function StrengthKey() {
  return (
    <span className="flex flex-col gap-1 w-full min-w-[118px]">
      <span
        className="h-2"
        style={{ background: "linear-gradient(90deg in oklab, #338ced, #383838, #e76624)" }}
      />
      <span className="flex justify-between gap-1">
        <span>Below</span>
        <span>Median</span>
        <span>Above</span>
      </span>
    </span>
  );
}

function Fingerprints({
  a,
  b,
  index,
  select,
}: {
  a: Uint8Array;
  b: Uint8Array;
  index: number;
  select: (index: number) => void;
}) {
  const size = useContext(StageSize);
  const columns = Math.sqrt(a.length);
  const grid = {
    columns,
    rows: columns,
    size,
    ruled: true,
    selected: index,
    onSelect: select,
  };
  return (
    <>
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
            paint={(x, y) => (hash[y * columns + x] ? BIT_ON : BIT_OFF)}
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
              a[y * columns + x] === b[y * columns + x] ? BIT_SAME : BIT_FLIPPED
            }
          />
        </div>
      </Stage>
    </>
  );
}

function Sample({ sampled, label, index, span, select }: {
  sampled: BitHash["sampled"];
  label: string;
  index?: number;
  span?: number;
  select?: (index: number) => void;
}) {
  const size = useContext(StageSize);
  return (
    <Pixels
      columns={sampled.width}
      rows={sampled.height}
      size={size}
      label={label}
      selected={index}
      span={span}
      onSelect={select}
      paint={(x, y) => {
        const v = Math.round(sampled.data[y * sampled.width + x]);
        return `rgb(${v} ${v} ${v})`;
      }}
    />
  );
}

function Selection({ title, values }: { title: string; values: ReactNode[] }) {
  return (
    <div aria-live="polite" className="mt-3 pt-2 border-t border-zinc-800 flex flex-wrap items-center gap-y-1 gap-x-5 text-[13px]">
      <span className="inline-flex items-center gap-2 font-medium">
        <span className="size-3 border-2 border-amber-400" />
        {title}
      </span>
      {values.map((value, i) => (
        <span key={i} className="inline-flex items-center gap-2 text-zinc-200">
          <span className="text-zinc-400">{labels[i]}</span>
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

  const area = waves ? undefined : {
    x: x / width,
    y: y / height,
    width: algorithm.span / width,
    height: 1 / height,
  };

  const draw: Overlay = (context, w, h) => {
    if (area) {
      context.strokeStyle = "#fbbf24";
      context.lineWidth = 2;
      context.strokeRect(area.x * w + 1, area.y * h + 1, area.width * w - 2, area.height * h - 2);
    } else if (waves) {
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
        {!waves && (
          <Stage title="Close-up">
            {[original, candidate].map((picture, i) => (
              <Thumbnail
                key={i}
                picture={picture}
                alt={`${labels[i]}, close-up of bit ${index + 1}`}
                crop={area}
                split={algorithm.span === 2}
              />
            ))}
          </Stage>
        )}
        <Stage title={`${width}×${height} grayscale`}>
          {[a, b].map((hash, i) => (
            <Sample
              key={i}
              sampled={hash.sampled}
              label={`${labels[i]}, grayscale`}
              {...(!waves && { index, span: algorithm.span, select })}
            />
          ))}
        </Stage>
        {waves && <Strengths {...{ a, b, index, select }} />}
        <Fingerprints a={a.bits} b={b.bits} index={index} select={select} />
      </Stages>
      <Selection
        title={
          waves
            ? `Selected wave, ${x + algorithm.firstWave} across, ${y + algorithm.firstWave} down`
            : `Bit ${index + 1}`
        }
        values={[a, b].map((hash, i) => (
          <span key={i} className="inline-flex items-center gap-1.5">
            {explainAnswer(algorithm, hash, index)}
            <Swatch color={hash.bits[index] ? BIT_ON : BIT_OFF} />
            {hash.bits[index]}
          </span>
        ))}
      />
      {(where || turned) && (
        <p className="mt-1.5 text-[13px] text-zinc-300">
          {where} {turned && `Matches when ${turned.name} at distance ${turned.distance}.`}
        </p>
      )}
    </>
  );
}

/** The picture, with whatever the selected answer looks at drawn on top. */
function Thumbnail({
  picture,
  alt,
  draw,
  crop,
  split,
}: {
  picture: Picture;
  alt: string;
  draw?: Overlay;
  crop?: { x: number; y: number; width: number; height: number };
  split?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = useContext(StageSize);
  const source = picture.canvas;
  const sx = (crop?.x ?? 0) * source.width;
  const sy = (crop?.y ?? 0) * source.height;
  const sw = (crop?.width ?? 1) * source.width;
  const sh = (crop?.height ?? 1) * source.height;
  const scale = Math.min(size / sw, size / sh);
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const density = window.devicePixelRatio || 1;
    canvas.width = width * density;
    canvas.height = height * density;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    context.scale(density, density);
    if (split) {
      context.fillStyle = "#fbbf24";
      context.fillRect(width / 2 - 0.5, 0, 1, height);
    }
    draw?.(context, width, height);
  }, [source, sx, sy, sw, sh, width, height, draw, split]);

  return (
    <span className="flex justify-center items-center" style={{ height: size }}>
      <canvas
        ref={ref}
        role="img"
        aria-label={alt}
        className={`rounded-[3px] ${crop ? "outline outline-amber-400" : ""}`}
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
