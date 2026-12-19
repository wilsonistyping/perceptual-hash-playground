import { ALGORITHMS, between, fingerprint, type AlgorithmId, type Fingerprints } from "./algorithms";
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

/** Adds the distance between two pictures under every algorithm that has hashed both. */
function record(distances: Distances, a: Fingerprints, b: Fingerprints) {
  for (const algorithm of ALGORITHMS) {
    const value = between(algorithm, a, b);
    if (value !== null) distances[algorithm.id].push(value);
  }
}

/** Distance between every pair of library pictures, grouped by how they relate. */
export function pairDistances(library: Hashed[]): Record<Relation, Distances> {
  const groups = {
    copy: emptyDistances(),
    lookalike: emptyDistances(),
    unrelated: emptyDistances(),
  };
  library.forEach((a, i) => {
    for (const b of library.slice(i + 1)) {
      record(groups[relation(a.entry, b.entry)], a.prints, b.prints);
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
    hashed.push({ entry: LIBRARY[i], prints: await fingerprint(picture) });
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
    reposts.push({ id, label, picture, prints: await fingerprint(picture) });
    await pause();
  }
  return reposts;
}

export type StressResults = Record<string, Distances>;

/** Distances from every work to its edited copies, one work at a time. */
export async function runStressTest(
  isStale: () => boolean,
  onProgress: (done: number, byRepost: StressResults) => void,
) {
  const byRepost: StressResults = Object.fromEntries(
    REPOSTS.map(({ id }) => [id, emptyDistances()]),
  );
  for (const [i, entry] of WORKS.entries()) {
    const original = await loadEntry(entry);
    const prints = await fingerprint(original);
    for (const repost of await makeReposts(original, isStale)) {
      record(byRepost[repost.id], prints, repost.prints);
      URL.revokeObjectURL(repost.picture.url);
    }
    URL.revokeObjectURL(original.url);
    if (isStale()) return;
    onProgress(i + 1, structuredClone(byRepost));
  }
}

/**
 * A rerun's results laid over the last run's. Each column keeps whichever run has tested
 * more pictures, so finished columns stay put while a newly loaded method fills in.
 */
export function mergeStress(last: StressResults | null, next: StressResults): StressResults {
  if (!last) return next;
  return Object.fromEntries(
    Object.entries(next).map(([repost, distances]) => [
      repost,
      Object.fromEntries(
        ALGORITHMS.map(({ id }) => [
          id,
          distances[id].length >= last[repost][id].length ? distances[id] : last[repost][id],
        ]),
      ) as Distances,
    ]),
  );
}
