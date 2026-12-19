import { useEffect, useState, useSyncExternalStore } from "react";
import { DINO_SIDE, signBits } from "./hash/dino";
import type { Reply, Request } from "./hash/dino.worker";
import { createCanvas, type Picture } from "./picture";

/** The DINOHash model is an 89 MB download, so it loads only when asked for. */
export const MODEL_BYTES = 89_291_760;
const MODEL_URL = "/models/dinohash-96.onnx";
/** Named after the model file's SHA-256, so a new model is downloaded afresh. */
const CACHE_NAME = "dinohash-a36e158a";

export type ModelState =
  | { status: "absent" }
  | { status: "loading"; loaded: number }
  | { status: "ready" }
  | { status: "failed" };

/** What DINOHash says about one picture. */
export interface LearnedHash {
  bits: Uint8Array;
  /** The model's score for each feature; a bit is 1 where its score is 0 or more. */
  values: Float32Array;
  /** The squashed picture the model saw. */
  input: HTMLCanvasElement;
}

interface Job {
  id: number;
  input: HTMLCanvasElement;
  signal?: AbortSignal;
  resolve: (hash: LearnedHash) => void;
  reject: (reason: Error) => void;
}

const ABSENT: ModelState = { status: "absent" };
const MISSED = new Error("DINOHash couldn't read the picture. Reload the page.");
let state: ModelState = ABSENT;
const listeners = new Set<() => void>();
let worker: Worker | null = null;
let checkedCache = false;

/** Jobs wait here and go to the worker one at a time, so a waiting job can still be dropped. */
const waiting: Job[] = [];
let running: Job | null = null;
let nextId = 0;

function setState(next: ModelState) {
  state = next;
  listeners.forEach((listener) => listener());
}

const send = (request: Request, transfer: Transferable[] = []) =>
  worker?.postMessage(request, transfer);

function runNext() {
  if (running) return;
  for (let job = waiting.shift(); job; job = waiting.shift()) {
    if (job.signal?.aborted) {
      job.reject(new DOMException("Hash no longer needed.", "AbortError"));
      continue;
    }
    running = job;
    const context = job.input.getContext("2d")!;
    const pixels = context.getImageData(0, 0, DINO_SIDE, DINO_SIDE).data;
    send({ type: "hash", id: job.id, pixels }, [pixels.buffer]);
    return;
  }
}

function receive({ data }: MessageEvent<Reply>) {
  if (data.type === "progress") return setState({ status: "loading", loaded: data.loaded });
  if (data.type === "ready") return setState({ status: "ready" });
  if (data.type === "failed") {
    worker?.terminate();
    worker = null;
    const dropped = [running, ...waiting.splice(0)];
    running = null;
    dropped.forEach((job) => job?.reject(MISSED));
    return setState({ status: "failed" });
  }
  const job = running;
  if (!job || job.id !== data.id) return;
  running = null;
  if (data.type === "hashed") {
    job.resolve({ bits: signBits(data.values), values: data.values, input: job.input });
  } else {
    job.reject(MISSED);
  }
  runNext();
}

export function loadModel() {
  if (state.status === "loading" || state.status === "ready") return;
  setState({ status: "loading", loaded: 0 });
  worker = new Worker(new URL("./hash/dino.worker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", receive);
  worker.addEventListener("error", () => receive({ data: { type: "failed" } } as MessageEvent<Reply>));
  send({
    type: "load",
    modelUrl: new URL(MODEL_URL, location.href).href,
    cacheName: CACHE_NAME,
  });
}

/** Someone who downloaded the model before gets it again without asking. */
async function loadIfCached() {
  if (checkedCache || !("caches" in window)) return;
  checkedCache = true;
  const cache = await caches.open(CACHE_NAME);
  if (await cache.match(new URL(MODEL_URL, location.href).href)) loadModel();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadIfCached();
  return () => listeners.delete(listener);
}

export function useModel(): ModelState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => ABSENT,
  );
}

export const modelReady = () => state.status === "ready";

/** DINOHash of a picture on screen. The last answer stays up until the next one lands. */
export function useLearned(picture: Picture | null): LearnedHash | null {
  const ready = useModel().status === "ready";
  const [hash, setHash] = useState<LearnedHash | null>(null);
  useEffect(() => {
    if (!picture || !ready) return;
    const abort = new AbortController();
    dinoHash(picture.canvas, { urgent: true, signal: abort.signal }).then(
      (next) => {
        if (!abort.signal.aborted) setHash(next);
      },
      // A dropped job needs no answer, and a failed model already shows its own error.
      () => {},
    );
    return () => abort.abort();
  }, [picture, ready]);
  return ready ? hash : null;
}

/**
 * Hashes a picture with DINOHash. `urgent` jumps the queue, for the pictures on screen;
 * `signal` drops the job if it is still waiting when the picture changes.
 */
export function dinoHash(
  picture: HTMLCanvasElement,
  { urgent = false, signal }: { urgent?: boolean; signal?: AbortSignal } = {},
): Promise<LearnedHash> {
  // The model was trained on pictures squashed to a square, not cropped to one.
  const { canvas: input, context } = createCanvas(DINO_SIDE, DINO_SIDE);
  context.drawImage(picture, 0, 0, DINO_SIDE, DINO_SIDE);
  return new Promise((resolve, reject) => {
    const job: Job = { id: nextId++, input, signal, resolve, reject };
    if (urgent) waiting.unshift(job);
    else waiting.push(job);
    runNext();
  });
}
