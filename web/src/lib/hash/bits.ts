import { resize, transpose, type Gray } from "./raster";

/**
 * A fingerprint made of yes/no answers. Bit i is `values[i] > against[i]`, and
 * both sides are kept so the interface can show why a bit came out as it did.
 */
export interface BitHash {
  side: number;
  bits: Uint8Array;
  values: Float32Array;
  against: Float32Array;
  /** The shrunken picture the answers were read from. */
  sampled: Gray;
}

function compare(side: number, values: Float32Array, against: Float32Array, sampled: Gray): BitHash {
  const bits = new Uint8Array(values.length);
  for (let i = 0; i < bits.length; i++) bits[i] = values[i] > against[i] ? 1 : 0;
  return { side, bits, values, against, sampled };
}

export function averageHash(image: Gray): BitHash {
  const small = resize(image, 8, 8);
  const mean = small.data.reduce((sum, v) => sum + v, 0) / 64;
  return compare(8, small.data, new Float32Array(64).fill(mean), small);
}

export function differenceHash(image: Gray): BitHash {
  const small = resize(image, 9, 8);
  const right = new Float32Array(64);
  const left = new Float32Array(64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      left[y * 8 + x] = small.data[y * 9 + x];
      right[y * 8 + x] = small.data[y * 9 + x + 1];
    }
  }
  return compare(8, right, left, small);
}

/**
 * Strength of each wave pattern in a square image. Row v, column u holds the
 * pattern with `firstWave + u` half-waves across and `firstWave + v` down.
 */
function waveStrengths(image: Gray, count: number, firstWave: number): Float32Array {
  const n = image.width;
  const basis = new Float64Array(count * n);
  for (let k = 0; k < count; k++) {
    const wave = k + firstWave;
    const norm = Math.sqrt((wave === 0 ? 1 : 2) / n);
    for (let x = 0; x < n; x++) {
      basis[k * n + x] = norm * Math.cos((Math.PI / (2 * n)) * wave * (2 * x + 1));
    }
  }

  const rows = new Float64Array(n * count);
  for (let y = 0; y < n; y++) {
    for (let u = 0; u < count; u++) {
      let sum = 0;
      for (let x = 0; x < n; x++) sum += image.data[y * n + x] * basis[u * n + x];
      rows[y * count + u] = sum;
    }
  }

  const out = new Float32Array(count * count);
  for (let v = 0; v < count; v++) {
    for (let u = 0; u < count; u++) {
      let sum = 0;
      for (let y = 0; y < n; y++) sum += rows[y * count + u] * basis[v * n + y];
      out[v * count + u] = sum;
    }
  }
  return out;
}

export function perceptualHash(image: Gray): BitHash {
  const small = resize(image, 32, 32);
  const waves = waveStrengths(small, 8, 0);
  const sorted = Float32Array.from(waves).sort();
  const median = (sorted[31] + sorted[32]) / 2;
  return compare(8, waves, new Float32Array(64).fill(median), small);
}

/** One pass of a centered moving average along x, with windows clipped at the edges. */
function boxRows({ width, height, data }: Gray, window: number): Gray {
  const out = new Float32Array(data.length);
  const before = Math.floor((window - 1) / 2);
  const after = window - 1 - before;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    let from = 0;
    let to = -1;
    for (let x = 0; x < width; x++) {
      while (to < Math.min(width - 1, x + after)) sum += data[row + ++to];
      while (from < x - before) sum -= data[row + from++];
      out[row + x] = sum / (to - from + 1);
    }
  }
  return { width, height, data: out };
}

/**
 * PDQ, after Meta's ThreatExchange reference: blur with two box passes each
 * way, sample 64×64, keep waves 1 to 16 in both directions, split at the median.
 */
export function pdqHash(image: Gray): BitHash {
  let blurred = image;
  for (let pass = 0; pass < 2; pass++) {
    blurred = boxRows(blurred, Math.ceil(image.width / 128));
    blurred = transpose(boxRows(transpose(blurred), Math.ceil(image.height / 128)));
  }

  const small: Gray = { width: 64, height: 64, data: new Float32Array(64 * 64) };
  for (let y = 0; y < 64; y++) {
    const sy = Math.floor(((y + 0.5) * image.height) / 64);
    for (let x = 0; x < 64; x++) {
      const sx = Math.floor(((x + 0.5) * image.width) / 64);
      small.data[y * 64 + x] = blurred.data[sy * image.width + sx];
    }
  }

  const waves = waveStrengths(small, 16, 1);
  const median = Float32Array.from(waves).sort()[127];
  return compare(16, waves, new Float32Array(256).fill(median), small);
}

export function differing(a: Uint8Array, b: Uint8Array): number {
  let count = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) count++;
  return count;
}

/** Most significant bit first, row by row: the layout `imagehash` prints. */
export function bitsToHex(bits: Uint8Array): string {
  let hex = "";
  for (let i = 0; i < bits.length; i += 4) {
    hex += ((bits[i] << 3) | (bits[i + 1] << 2) | (bits[i + 2] << 1) | bits[i + 3]).toString(16);
  }
  return hex;
}

export function bytesToBits(bytes: Uint8Array): Uint8Array {
  const bits = new Uint8Array(bytes.length * 8);
  for (let i = 0; i < bits.length; i++) bits[i] = (bytes[i >> 3] >> (7 - (i & 7))) & 1;
  return bits;
}
