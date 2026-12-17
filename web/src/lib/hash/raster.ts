export interface Gray {
  width: number;
  height: number;
  data: Float32Array;
}

export interface Rgba {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Luma with Pillow's integer weights, so results line up with `imagehash`. */
export function toGray({ width, height, data }: Rgba): Gray {
  const out = new Float32Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = (data[p] * 19595 + data[p + 1] * 38470 + data[p + 2] * 7471 + 0x8000) >> 16;
  }
  return { width, height, data: out };
}

function lanczos3(x: number): number {
  if (x === 0) return 1;
  if (x <= -3 || x >= 3) return 0;
  const px = Math.PI * x;
  return (3 * Math.sin(px) * Math.sin(px / 3)) / (px * px);
}

/** Resamples along x; `resize` calls it twice with a transpose in between. */
function resampleRows({ width, height, data }: Gray, target: number): Gray {
  const scale = width / target;
  const support = 3 * Math.max(scale, 1);
  const filterScale = Math.max(scale, 1);
  const out = new Float32Array(target * height);

  for (let x = 0; x < target; x++) {
    const center = (x + 0.5) * scale;
    const from = Math.max(0, Math.trunc(center - support + 0.5));
    const to = Math.min(width, Math.trunc(center + support + 0.5));
    const weights: number[] = [];
    let total = 0;
    for (let s = from; s < to; s++) {
      const w = lanczos3((s - center + 0.5) / filterScale);
      weights.push(w);
      total += w;
    }
    for (let y = 0; y < height; y++) {
      let sum = 0;
      for (let s = from; s < to; s++) sum += data[y * width + s] * weights[s - from];
      out[y * target + x] = Math.min(255, Math.max(0, Math.round(sum / total)));
    }
  }
  return { width: target, height, data: out };
}

export function transpose({ width, height, data }: Gray): Gray {
  const out = new Float32Array(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) out[x * height + y] = data[y * width + x];
  }
  return { width: height, height: width, data: out };
}

/** Pillow-compatible Lanczos resize, ignoring aspect ratio as hashes do. */
export function resize(image: Gray, width: number, height: number): Gray {
  return transpose(resampleRows(transpose(resampleRows(image, width)), height));
}

export type Orientation =
  | "upright"
  | "mirrored"
  | "turned 90°"
  | "turned 180°"
  | "turned 270°"
  | "mirrored and turned 90°"
  | "flipped upside down"
  | "mirrored and turned 270°";

function mirror({ width, height, data }: Gray): Gray {
  const out = new Float32Array(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) out[y * width + x] = data[y * width + width - 1 - x];
  }
  return { width, height, data: out };
}

/** The seven other ways to turn or flip a picture, named by what was done to it. */
export function otherOrientations(image: Gray): { name: Orientation; image: Gray }[] {
  const turn = (g: Gray) => mirror(transpose(g));
  const r90 = turn(image);
  const r180 = turn(r90);
  const r270 = turn(r180);
  const m = mirror(image);
  const m90 = turn(m);
  const m180 = turn(m90);
  const m270 = turn(m180);
  return [
    { name: "mirrored", image: m },
    { name: "turned 90°", image: r90 },
    { name: "turned 180°", image: r180 },
    { name: "turned 270°", image: r270 },
    { name: "flipped upside down", image: m180 },
    { name: "mirrored and turned 90°", image: m90 },
    { name: "mirrored and turned 270°", image: m270 },
  ];
}
