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
import { explainAnswer, tellingAnswer, whereChanged, type Half } from "@/lib/explain";
import type { BitHash } from "@/lib/hash/bits";
import { createCanvas, type Picture } from "@/lib/picture";
import { BIT_FLIPPED, BIT_OFF, BIT_ON, BIT_SAME, gridEvents, Pixels } from "./Pixels";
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
  const at = (distance: number) => `${100 * distance / algorithm.size}%`;
  const ticks = algorithm.kind === "color" ? [0, 100, 200, 300, 400, algorithm.size]
    : [0, 1, 2, 3, 4].map((i) => i * algorithm.size / 4);

  return (
    <header className={styles.result}>
      <div className={styles.verdict}>
        <h2 className="text-xl leading-tight font-semibold tracking-tight">{algorithm.name}</h2>
        <span className={matches ? "text-green-400" : "text-bad"}>
          {matches ? "Match" : "No match"}
        </span>
        {algorithm.kind !== "color" && (
          <span className={styles.matching}>
            Matching bits <strong>{algorithm.size - value}/{algorithm.size}</strong>
          </span>
        )}
      </div>
      <div>
        <dl className={styles.stats}>
          <div>
            <dt><i className={styles.distance} />{algorithm.kind === "color" ? "RGB distance" : "Distance"}</dt>
            <dd>{value}</dd>
          </div>
          <div>
            <dt><i className={styles.cutoff} />Cutoff</dt>
            <dd>{cutoff}</dd>
          </div>
          {range && (
            <div>
              <dt><i className={styles.range} />Unrelated pairs (middle 90%)</dt>
              <dd>{range[0]}–{range[1]}</dd>
            </div>
          )}
        </dl>
        <div className={styles.plot} aria-hidden="true">
          {ticks.map((n) => (
            <span key={n} style={{ left: at(n) }}>{n}</span>
          ))}
          {range && <i className={styles.range} style={{ left: at(range[0]), width: at(range[1] - range[0]) }} />}
          <i className={styles.distance} style={{ width: at(value) }} />
          <i className={styles.cutoff} style={{ left: at(cutoff) }} />
        </div>
      </div>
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
  events,
  file,
  children,
}: Pair & {
  draw?: Overlay;
  events?: ReturnType<typeof gridEvents>;
  file?: boolean;
  children: ReactNode;
}) {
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
            {file && (
              <small className="ml-2 text-zinc-400">
                {[original, candidate][i].byteSize.toLocaleString("en-US")} bytes
              </small>
            )}
          </span>
        ))}
      </div>
      <div className={styles.stages}>
        <Stage title={<span className="sr-only lg:not-sr-only">Pictures</span>}>
          {[original, candidate].map((picture, i) => (
            <div className={styles.picture} key={labels[i]} ref={i === 0 ? cell : undefined}>
              <span style={{ bottom: `calc(50% + ${size / 2}px)` }}>
                {labels[i]}
                {file && <small>{picture.byteSize.toLocaleString("en-US")} bytes</small>}
              </span>
              <Thumbnail
                picture={picture}
                alt={`${labels[i]}: ${picture.name}`}
                draw={draw}
                events={events}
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

function patternRanks(hash: BitHash) {
  // Equal strengths share the best rank in their group. Ties at the median
  // can leave fewer than half the bits set, so use the actual count.
  const sorted = hash.values.slice().sort().reverse();
  return {
    ranks: hash.values.map((value) => sorted.indexOf(value) + 1),
    count: hash.bits.reduce((n, bit) => n + bit, 0),
  };
}

function rankColor(rank: number, total: number) {
  const t = (total - rank) / (total - 1);
  return `rgb(${24 + 178 * t} ${36 + 197 * t} ${60 + 195 * t})`;
}

function Pattern({
  across, down, index, a, b, select, pinned, setPinned, setPreview,
}: {
  across: number;
  down: number;
  index: number;
  a: BitHash;
  b: BitHash;
  select: (index: number) => void;
  pinned: boolean;
  setPinned: (pinned: boolean) => void;
  setPreview: (preview: boolean) => void;
}) {
  const size = useContext(StageSize);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    canvas.current?.getContext("2d")?.drawImage(drawWave(across, down, false), 0, 0);
  }, [across, down]);

  const pictures = useMemo(() => [a, b].map(patternRanks), [a, b]);
  const total = a.bits.length;
  return (
    <>
      <Stage
        title="Pattern ranks"
        legend={
          <>
            1
            <span className="h-2 w-12" style={{
              background: `linear-gradient(to right, ${rankColor(1, total)}, ${rankColor(total, total)})`,
            }} />
            {total}
          </>
        }
      >
        {pictures.map(({ ranks }, i) => (
          <Pixels
            key={i}
            columns={a.side}
            rows={a.side}
            size={size}
            ruled
            selected={index}
            onSelect={select}
            label={`${labels[i]}, pattern ranks`}
            paint={(x, y) => rankColor(ranks[y * a.side + x], total)}
          />
        ))}
      </Stage>
      <Stage title={`Pattern ${index + 1}`}>
        <div className={styles.pattern} aria-live="polite">
          {pictures.map(({ ranks, count }, i) => {
            const rank = ranks[index];
            const bit = [a, b][i].bits[index];
            return (
              <div key={i} className={styles.rank} style={{ width: size }}>
                <span className="font-medium text-zinc-100">{labels[i]}</span>
                <span>Rank <strong>{rank}/{total}</strong></span>
                <div className={styles.meter} aria-hidden="true">
                  <span style={{ width: `${100 * count / total}%`, background: BIT_ON }} />
                  <span style={{ background: BIT_OFF }} />
                  <i style={{ left: `${100 * (rank - 0.5) / total}%` }} />
                </div>
                <span className="sr-only">{count} patterns get 1. Bit {bit}</span>
                <div className={styles.outcomes} aria-hidden="true">
                  {(count ? [1, 0] : [0]).map((value) => (
                    <span key={value} className={value === bit ? "text-amber-400 font-bold" : ""}>
                      <Swatch color={value ? BIT_ON : BIT_OFF} /> {value}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
          <button
            type="button"
            className={styles.overlay}
            aria-pressed={pinned}
            aria-label="Overlay pattern on both pictures"
            onPointerEnter={(event) => { if (event.pointerType === "mouse") setPreview(true); }}
            onPointerLeave={() => setPreview(false)}
            onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setPreview(true); }}
            onBlur={() => setPreview(false)}
            onClick={() => {
              setPreview(false);
              setPinned(!pinned);
            }}
          >
            <canvas width={128} height={128} ref={canvas} style={{ width: size, height: size }} />
            <span>Overlay</span>
          </button>
        </div>
      </Stage>
    </>
  );
}

function Fingerprints({
  a,
  b,
  index,
  select,
  half,
}: {
  a: Uint8Array;
  b: Uint8Array;
  index: number;
  select: (index: number) => void;
  half?: Half;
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
            Different
            <span className="flex items-center gap-1.5">
              <Swatch color={BIT_SAME} /> Same
            </span>
          </>
        }
      >
        <div className={styles.difference} data-half={half}>
          <Pixels
            {...grid}
            label={half ? `Bit differences. Most changes are in the ${half} half.` : "Bit differences"}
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
    <div
      aria-live="polite"
      className="mt-3 pt-2 border-t border-zinc-800 flex flex-col items-start sm:flex-row sm:flex-wrap sm:items-center gap-y-1 gap-x-5 text-[13px]"
    >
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

  const [pinned, setPinned] = useState(false);
  const [preview, setPreview] = useState(false);
  const overlay = pinned || preview;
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
    } else if (waves && overlay) {
      context.drawImage(drawWave(x + algorithm.firstWave, y + algorithm.firstWave), 0, 0, w, h);
    }
  };

  return (
    <>
      <Stages
        original={original}
        candidate={candidate}
        draw={draw}
        events={waves ? undefined : gridEvents(width, height, algorithm.span, index, select)}
      >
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
        {waves && (
          <Pattern
            across={x + algorithm.firstWave}
            down={y + algorithm.firstWave}
            {...{ index, a, b, select, pinned, setPinned, setPreview }}
          />
        )}
        <Fingerprints a={a.bits} b={b.bits} index={index} select={select} half={where?.half} />
      </Stages>
      {!waves && (
        <Selection
          title={`Bit ${index + 1}`}
          values={[a, b].map((hash, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              {explainAnswer(algorithm, hash, index)}
              <Swatch color={hash.bits[index] ? BIT_ON : BIT_OFF} />
              {hash.bits[index]}
            </span>
          ))}
        />
      )}
      {(where?.detail || turned) && (
        <p className="mt-1.5 text-[13px] text-zinc-300">
          {where?.detail} {turned && `Matches when ${turned.name} at distance ${turned.distance}.`}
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
  events,
}: {
  events?: ReturnType<typeof gridEvents>;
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
        {...events}
        className={`rounded-[3px] ${events ? "cursor-crosshair" : ""} ${crop ? "outline outline-amber-400" : ""}`}
        style={{ width, height }}
      />
    </span>
  );
}

/** A wave pattern: amber where it expects light, black where it expects dark. */
function drawWave(across: number, down: number, overlay = true): HTMLCanvasElement {
  const size = 128;
  const { canvas, context } = createCanvas(size, size);
  const pixels = context.createImageData(size, size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const level =
        Math.cos((Math.PI * across * (column + 0.5)) / size) *
        Math.cos((Math.PI * down * (row + 0.5)) / size);
      const gray = (level + 1) * 127.5;
      const color = level > 0 ? [251, 191, 36] : [0, 0, 0];
      pixels.data.set(
        overlay ? [...color, Math.abs(level) * 145] : [gray, gray, gray, 255],
        (row * size + column) * 4,
      );
    }
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}
