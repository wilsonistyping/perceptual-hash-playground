import {
  averageHash,
  differenceHash,
  differing,
  pdqHash,
  perceptualHash,
  type BitHash,
} from "./hash/bits";
import { otherOrientations, type Gray, type Orientation } from "./hash/raster";
import type { Picture } from "./picture";

export type AlgorithmId = "sha256" | "color" | "ahash" | "dhash" | "phash" | "pdq";

interface Base {
  id: AlgorithmId;
  name: string;
  /** How it works, for someone who has never met it. */
  method: string;
  /** What it is blind to. */
  weakness: string;
  /** Largest possible distance. */
  size: number;
  defaultCutoff: number;
  cutoff: { max: number; step: number; labels: number[] } | null;
}

export interface FileAlgorithm extends Base {
  kind: "file";
}
export interface ColorAlgorithm extends Base {
  kind: "color";
}
/** Each bit belongs to an area of the picture. */
export interface AreaAlgorithm extends Base {
  kind: "areas";
  /** Squares each answer spans: 1 for aHash, 2 for dHash's neighbors. */
  span: 1 | 2;
  hash: (image: Gray) => BitHash;
}
/** Each bit belongs to a wave pattern covering the whole picture. */
export interface WaveAlgorithm extends Base {
  kind: "waves";
  firstWave: 0 | 1;
  hash: (image: Gray) => BitHash;
}
export type GridAlgorithm = AreaAlgorithm | WaveAlgorithm;
export type Algorithm = FileAlgorithm | ColorAlgorithm | GridAlgorithm;

const BITS_64 = { max: 32, step: 1, labels: [0, 8, 16, 24, 32] };

export const ALGORITHMS: Algorithm[] = [
  {
    id: "sha256",
    kind: "file",
    name: "SHA-256",
    method:
      "Calculates a 256-bit fingerprint from the file's bytes. Only an exact match counts.",
    weakness: "Saving the same picture as a new JPEG can change about half the bits.",
    size: 256,
    defaultCutoff: 0,
    cutoff: null,
  },
  {
    id: "color",
    kind: "color",
    name: "Average color",
    method:
      "Averages the red, green and blue channels, then measures the distance between the two colors. Black and white are 441 units apart.",
    weakness: "Unrelated pictures can share an average color.",
    size: 441,
    defaultCutoff: 20,
    cutoff: { max: 100, step: 5, labels: [0, 25, 50, 75, 100] },
  },
  {
    id: "ahash",
    kind: "areas",
    span: 1,
    name: "aHash",
    method:
      "Compares each of 64 gray squares with the picture's average brightness. Brighter squares get a 1.",
    weakness: "Different pictures with similar lighting can match.",
    size: 64,
    defaultCutoff: 10,
    cutoff: BITS_64,
    hash: averageHash,
  },
  {
    id: "dhash",
    kind: "areas",
    span: 2,
    name: "dHash",
    method:
      "Compares neighboring squares in each row of a 9×8 grid. The bit is 1 when the right square is brighter.",
    weakness: "Mirroring reverses the comparisons.",
    size: 64,
    defaultCutoff: 10,
    cutoff: BITS_64,
    hash: differenceHash,
  },
  {
    id: "phash",
    kind: "waves",
    firstWave: 0,
    name: "pHash",
    method:
      "Ranks 64 patterns of light and dark by how closely each fits a 32×32 copy of the picture. The top half get a 1.",
    weakness: "Cropping or rotating shifts the patterns.",
    size: 64,
    defaultCutoff: 10,
    cutoff: BITS_64,
    hash: perceptualHash,
  },
  {
    id: "pdq",
    kind: "waves",
    firstWave: 1,
    name: "PDQ",
    method:
      "Blurs the picture, samples it at 64×64 and ranks 256 patterns of light and dark by how closely each fits. The top half get a 1.",
    weakness: "Cropping or rotating shifts the patterns.",
    size: 256,
    defaultCutoff: 31,
    cutoff: { max: 64, step: 1, labels: [0, 16, 31, 48, 64] },
    hash: pdqHash,
  },
];

export const algorithmById = Object.fromEntries(
  ALGORITHMS.map((algorithm) => [algorithm.id, algorithm]),
) as Record<AlgorithmId, Algorithm>;

export type Cutoffs = Record<AlgorithmId, number>;

export const DEFAULT_CUTOFFS = Object.fromEntries(
  ALGORITHMS.map((algorithm) => [algorithm.id, algorithm.defaultCutoff]),
) as Cutoffs;

/** A picture's compact form under every algorithm: bits, or an average color. */
export type Fingerprints = Record<AlgorithmId, Uint8Array>;

export function fingerprint(picture: Picture): Fingerprints {
  return Object.fromEntries(
    ALGORITHMS.map((algorithm) => {
      if (algorithm.kind === "file") return [algorithm.id, picture.digest];
      if (algorithm.kind === "color") return [algorithm.id, Uint8Array.from(picture.averageColor)];
      return [algorithm.id, algorithm.hash(picture.gray).bits];
    }),
  ) as Fingerprints;
}

export function distance(algorithm: Algorithm, a: Uint8Array, b: Uint8Array): number {
  if (algorithm.kind === "color") {
    return Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
  }
  return differing(a, b);
}

/** The turned or flipped version of `candidate` closest to `original`. */
export function bestOrientation(
  algorithm: GridAlgorithm,
  original: Uint8Array,
  candidate: Gray,
): { name: Orientation; distance: number } {
  return otherOrientations(candidate)
    .map(({ name, image }) => ({
      name,
      distance: differing(original, algorithm.hash(image).bits),
    }))
    .reduce((best, next) => (next.distance < best.distance ? next : best));
}
