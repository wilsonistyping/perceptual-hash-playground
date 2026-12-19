import type { Algorithm, GridAlgorithm } from "./algorithms";
import type { BitHash } from "./hash/bits";

/** Where the changed answers sit, if they clearly sit somewhere. */
function whereChanged(algorithm: GridAlgorithm, a: BitHash, b: BitHash): string | null {
  const { side } = a;
  const changed: [number, number][] = [];
  a.bits.forEach((bit, i) => {
    if (bit !== b.bits[i]) changed.push([i % side, Math.floor(i / side)]);
  });
  if (changed.length < 4) return null;
  const share = (test: (x: number, y: number) => boolean) =>
    changed.filter(([x, y]) => test(x, y)).length / changed.length;

  if (algorithm.kind === "waves") {
    if (share((x, y) => x + y >= side) >= 0.7) return "Most changes are in the fine detail.";
    if (share((x, y) => x + y < side - 1) >= 0.7) return "Most changes are in the broad shapes.";
    return null;
  }
  const half = side / 2;
  const places: [string, number][] = [
    ["top", share((_, y) => y < half)],
    ["bottom", share((_, y) => y >= half)],
    ["left", share((x) => x < half)],
    ["right", share((x) => x >= half)],
  ];
  const [place, most] = places.reduce((best, next) => (next[1] > best[1] ? next : best));
  return most >= 0.75 ? `Most changes are in the ${place} half.` : null;
}

export function explainCount(algorithm: Algorithm, distance: number) {
  return distance === 0
    ? `All ${algorithm.size} answers are the same.`
    : `${distance} of ${algorithm.size} answers changed.`;
}

export function explainBits(algorithm: GridAlgorithm, a: BitHash, b: BitHash, distance: number) {
  const count = explainCount(algorithm, distance);
  return [count, distance > 0 && whereChanged(algorithm, a, b)].filter(Boolean).join(" ");
}

export function explainRange(algorithm: Algorithm, [low, high]: [number, number]) {
  return `Two unrelated pictures usually land between ${low} and ${high}.`;
}

/** What one answer says about each picture. */
export function explainAnswer(algorithm: GridAlgorithm, hash: BitHash, i: number): string {
  const yes = hash.bits[i] === 1;
  const value = Math.round(hash.values[i]);
  const against = Math.round(hash.against[i]);
  if (algorithm.kind === "waves") return yes ? "stronger than the median" : "weaker than the median";
  if (algorithm.span === 2) {
    return yes ? `gets brighter, ${against} to ${value}` : `does not get brighter, ${against} to ${value}`;
  }
  return yes ? `${value}, above the average of ${against}` : `${value}, not above the average of ${against}`;
}

/** The changed answer that moved furthest, or one from the middle if none did. */
export function tellingAnswer(a: BitHash, b: BitHash): number {
  let best = Math.floor(a.side / 2) * a.side + Math.floor(a.side / 2);
  let gap = -1;
  a.bits.forEach((bit, i) => {
    if (bit === b.bits[i]) return;
    const moved = Math.abs(a.values[i] - a.against[i]) + Math.abs(b.values[i] - b.against[i]);
    if (moved > gap) {
      gap = moved;
      best = i;
    }
  });
  return best;
}
