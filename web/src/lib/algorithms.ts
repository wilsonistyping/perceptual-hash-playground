import {
  averageHash,
  differenceHash,
  differing,
  pdqHash,
  perceptualHash,
  type BitHash,
} from "./hash/bits";
import { otherOrientations, type Gray, type Orientation } from "./hash/raster";
import { dinoHash, modelReady } from "./model";
import type { Picture } from "./picture";

export type AlgorithmId = "sha256" | "color" | "ahash" | "dhash" | "phash" | "pdq" | "dinohash";

interface Base {
  id: AlgorithmId;
  name: string;
  /** What the method looks at, in a few words. */
  reads: string;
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
/** Each bit belongs to a feature a neural network learned. Needs the model loaded. */
export interface LearnedAlgorithm extends Base {
  kind: "learned";
  id: "dinohash";
}
export type GridAlgorithm = AreaAlgorithm | WaveAlgorithm;
export type Algorithm = FileAlgorithm | ColorAlgorithm | GridAlgorithm | LearnedAlgorithm;

const BITS_64 = { max: 32, step: 1, labels: [0, 8, 16, 24, 32] };

export const ALGORITHMS: Algorithm[] = [
  {
    id: "sha256",
    kind: "file",
    name: "SHA-256",
    reads: "Every byte of the file",
    method:
      "Scrambles the file's bytes into 256 bits. Changing a single byte changes about half of them, so two files either match exactly or look unrelated.",
    weakness: "any re-save, even one nobody can see",
    size: 256,
    defaultCutoff: 0,
    cutoff: null,
  },
  {
    id: "color",
    kind: "color",
    name: "Average color",
    reads: "One color for the whole picture",
    method:
      "Averages every pixel into one color, then measures how far apart two colors are. Black to white is 441.",
    weakness: "recoloring, and unrelated pictures that share a palette",
    size: 441,
    defaultCutoff: 20,
    cutoff: { max: 100, step: 5, labels: [0, 25, 50, 75, 100] },
  },
  {
    id: "ahash",
    kind: "areas",
    span: 1,
    name: "aHash",
    reads: "Which areas are brighter than average",
    method:
      "Shrinks the picture to 8×8 gray squares. Each bit says whether a square is brighter than the average of all 64.",
    weakness: "cropping, and unrelated pictures lit the same way",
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
    reads: "Where it gets brighter, left to right",
    method:
      "Shrinks the picture to 9×8 gray squares. Each bit says whether a square is brighter than the one on its left.",
    weakness: "mirroring, and flat areas such as clear sky",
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
    reads: "The 64 broadest light and dark patterns",
    method:
      "Describes the picture as a mix of light and dark waves. Each bit says whether one of the 64 broadest waves is stronger than the median.",
    weakness: "cropping and turning",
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
    reads: "256 light and dark patterns",
    method:
      "pHash's idea with four times the detail. Meta published it in 2019 for matching known harmful images, with 31 as the suggested cutoff.",
    weakness: "cropping and turning",
    size: 256,
    defaultCutoff: 31,
    cutoff: { max: 64, step: 1, labels: [0, 16, 31, 48, 64] },
    hash: pdqHash,
  },
  {
    id: "dinohash",
    kind: "learned",
    name: "DINOHash",
    reads: "96 features a neural network learned",
    method:
      "Runs the picture through DINOv2, a neural network, which scores 96 features of what it shows. Each bit says whether a score is above zero. Published in 2025 and trained to hold steady through crops and edits.",
    weakness: "different pictures of the same subject",
    size: 96,
    // Unrelated library pictures start at 24.
    defaultCutoff: 20,
    cutoff: { max: 48, step: 1, labels: [0, 12, 24, 36, 48] },
  },
];

export const algorithmById = Object.fromEntries(
  ALGORITHMS.map((algorithm) => [algorithm.id, algorithm]),
) as Record<AlgorithmId, Algorithm>;

export type Cutoffs = Record<AlgorithmId, number>;

export const DEFAULT_CUTOFFS = Object.fromEntries(
  ALGORITHMS.map((algorithm) => [algorithm.id, algorithm.defaultCutoff]),
) as Cutoffs;

type LearnedId = LearnedAlgorithm["id"];
type MathPrints = Record<Exclude<AlgorithmId, LearnedId>, Uint8Array>;

/**
 * A picture's compact form under every algorithm: bits, or an average color.
 * The learned one is missing until its model is loaded.
 */
export type Fingerprints = MathPrints & Record<LearnedId, Uint8Array | null>;

/** The fingerprints that are plain arithmetic, ready at once. */
export function mathPrints(picture: Picture): MathPrints {
  return Object.fromEntries(
    ALGORITHMS.flatMap((algorithm) => {
      if (algorithm.kind === "learned") return [];
      if (algorithm.kind === "file") return [[algorithm.id, picture.digest]];
      if (algorithm.kind === "color") return [[algorithm.id, Uint8Array.from(picture.averageColor)]];
      return [[algorithm.id, algorithm.hash(picture.gray).bits]];
    }),
  ) as MathPrints;
}

export async function fingerprint(picture: Picture): Promise<Fingerprints> {
  return {
    ...mathPrints(picture),
    dinohash: modelReady() ? (await dinoHash(picture.canvas)).bits : null,
  };
}

/** How many columns a fingerprint's bits are drawn in. */
export const columnsOf = (algorithm: Algorithm) =>
  algorithm.kind === "learned" ? 12 : Math.sqrt(algorithm.size);

export function distance(algorithm: Algorithm, a: Uint8Array, b: Uint8Array): number {
  if (algorithm.kind === "color") {
    return Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
  }
  return differing(a, b);
}

/** The distance between two pictures, once both have this algorithm's fingerprint. */
export function between(algorithm: Algorithm, a: Fingerprints, b: Fingerprints): number | null {
  const x = a[algorithm.id];
  const y = b[algorithm.id];
  return x && y ? distance(algorithm, x, y) : null;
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
