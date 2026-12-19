import { ALGORITHMS, distance, fingerprint, type AlgorithmId, type Fingerprints } from "./algorithms";
import { applyEdit, REPOSTS } from "./edits";
import entries from "./library.json";
import { loadPicture, type Picture } from "./picture";

export type LibraryEntry = (typeof entries)[number];

export const LIBRARY: LibraryEntry[] = entries;

export const libraryUrl = (entry: LibraryEntry) => `/library/${entry.id}.jpg`;

/** One entry per work, so a painting with several scans counts once. */
export const WORKS = LIBRARY.filter(
  (entry, i) => LIBRARY.findIndex((other) => other.work === entry.work) === i,
);

export async function loadEntry(entry: LibraryEntry): Promise<Picture> {
  const response = await fetch(libraryUrl(entry));
  if (!response.ok) throw new Error(`Couldn't load ${entry.title}. Reload the page.`);
  return loadPicture(await response.blob(), entry.title);
}

/** copy: the same picture, altered. lookalike: a different picture that resembles it. */
export type Relation = "copy" | "lookalike" | "unrelated";

export function relation(a: LibraryEntry, b: LibraryEntry): Relation {
  if (a.work === b.work) return "copy";
  return a.series === b.series ? "lookalike" : "unrelated";
}

export interface Hashed {
  entry: LibraryEntry;
  prints: Fingerprints;
}

export type Distances = Record<AlgorithmId, number[]>;

/** Where two unrelated pictures usually land under each method, once the library is hashed. */
export type Ranges = Partial<Record<AlgorithmId, [number, number]>>;

export const emptyDistances = () =>
  Object.fromEntries(ALGORITHMS.map(({ id }) => [id, [] as number[]])) as Distances;

/** Distance between every pair of library pictures, grouped by how they relate. */
export function pairDistances(library: Hashed[]): Record<Relation, Distances> {
  const groups = {
    copy: emptyDistances(),
    lookalike: emptyDistances(),
    unrelated: emptyDistances(),
  };
  library.forEach((a, i) => {
    for (const b of library.slice(i + 1)) {
      const group = groups[relation(a.entry, b.entry)];
      for (const algorithm of ALGORITHMS) {
        group[algorithm.id].push(
          distance(algorithm, a.prints[algorithm.id], b.prints[algorithm.id]),
        );
      }
    }
  });
  return groups;
}

/** The range that holds the middle 90% of values. */
export function usualRange(values: number[]): [number, number] {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.round(q * (sorted.length - 1))];
  return [at(0.05), at(0.95)];
}

const pause = () => new Promise((resolve) => setTimeout(resolve));

export async function hashLibrary(isStale: () => boolean): Promise<Hashed[]> {
  const pictures = await Promise.all(LIBRARY.map(loadEntry));
  const hashed: Hashed[] = [];
  for (const [i, picture] of pictures.entries()) {
    if (isStale()) break;
    hashed.push({ entry: LIBRARY[i], prints: fingerprint(picture) });
    URL.revokeObjectURL(picture.url);
    await pause();
  }
  return hashed;
}

export interface Repost {
  id: string;
  label: string;
  picture: Picture;
  prints: Fingerprints;
}

export async function makeReposts(original: Picture, isStale = () => false): Promise<Repost[]> {
  const reposts: Repost[] = [];
  for (const { id, label, edit } of REPOSTS) {
    if (isStale()) break;
    const picture = await applyEdit(original, edit);
    reposts.push({ id, label, picture, prints: fingerprint(picture) });
    await pause();
  }
  return reposts;
}

/** Distances from every work to its edited copies, one work at a time. */
export async function runStressTest(
  onProgress: (done: number, byRepost: Record<string, Distances>) => void,
) {
  const byRepost = Object.fromEntries(REPOSTS.map(({ id }) => [id, emptyDistances()]));
  for (const [i, entry] of WORKS.entries()) {
    const original = await loadEntry(entry);
    const prints = fingerprint(original);
    for (const repost of await makeReposts(original)) {
      for (const algorithm of ALGORITHMS) {
        byRepost[repost.id][algorithm.id].push(
          distance(algorithm, prints[algorithm.id], repost.prints[algorithm.id]),
        );
      }
      URL.revokeObjectURL(repost.picture.url);
    }
    URL.revokeObjectURL(original.url);
    onProgress(i + 1, { ...byRepost });
  }
}
