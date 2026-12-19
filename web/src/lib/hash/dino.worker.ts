// Runs DINOHash off the main thread, on the graphics card where the browser allows it.

import * as ort from "onnxruntime-web/webgpu";
import { DINO_SIDE, toModelInput } from "./dino";

export type Request =
  | { type: "load"; modelUrl: string; cacheName: string }
  | { type: "hash"; id: number; pixels: Uint8ClampedArray };

export type Reply =
  | { type: "progress"; loaded: number }
  | { type: "ready" }
  | { type: "failed" }
  | { type: "hashed"; id: number; values: Float32Array }
  | { type: "missed"; id: number };

const reply = (message: Reply) => postMessage(message);

let session: ort.InferenceSession | null = null;

/** How many parts each file was cut into, by path. scripts/split.mjs writes the list. */
type Split = Record<string, number>;

async function splitFiles(): Promise<Split> {
  try {
    const response = await fetch("/parts.json");
    // There is no list in development, where nothing is split.
    return response.ok ? await response.json() : {};
  } catch {
    return {};
  }
}

/** A file's bytes, read from its parts in order when it was split. */
async function download(
  url: string,
  parts: number | undefined,
  onProgress?: (loaded: number) => void,
): Promise<Uint8Array> {
  const urls = parts ? Array.from({ length: parts }, (_, i) => `${url}.part${i}`) : [url];
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (const part of urls) {
    const response = await fetch(part);
    if (!response.ok || !response.body) throw new Error(`${part} failed: ${response.status}`);
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.length;
      onProgress?.(loaded);
    }
  }
  const bytes = new Uint8Array(loaded);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return bytes;
}

/** The model's bytes, kept whole in the browser's cache after the first download. */
async function fetchModel(url: string, cacheName: string, split: Split): Promise<Uint8Array> {
  // Cache storage only exists on secure pages.
  const cache = "caches" in self ? await caches.open(cacheName) : null;
  const cached = await cache?.match(url);
  if (cached) {
    const bytes = new Uint8Array(await cached.arrayBuffer());
    reply({ type: "progress", loaded: bytes.length });
    return bytes;
  }

  const bytes = await download(url, split[new URL(url).pathname], (loaded) =>
    reply({ type: "progress", loaded }),
  );
  await cache?.put(url, new Response(bytes.slice()));
  return bytes;
}

/** Hands the runtime its WebAssembly file when the build split it. */
async function loadRuntime(split: Split) {
  const path = Object.keys(split).find((path) => path.endsWith(".wasm"));
  if (path) ort.env.wasm.wasmBinary = await download(path, split[path]);
}

async function load(modelUrl: string, cacheName: string) {
  const split = await splitFiles();
  const [model] = await Promise.all([fetchModel(modelUrl, cacheName, split), loadRuntime(split)]);
  // Errors only: the runtime warns about every model whose shape arithmetic stays on the processor.
  const quiet = { logSeverityLevel: 3 } as const;
  try {
    session = await ort.InferenceSession.create(model, { ...quiet, executionProviders: ["webgpu"] });
  } catch {
    session = await ort.InferenceSession.create(model, { ...quiet, executionProviders: ["wasm"] });
  }
}

async function hash(pixels: Uint8ClampedArray): Promise<Float32Array> {
  if (!session) throw new Error("The model is not loaded.");
  const input = new ort.Tensor("float32", toModelInput(pixels), [1, 3, DINO_SIDE, DINO_SIDE]);
  const output = await session.run({ [session.inputNames[0]]: input });
  return Float32Array.from(output[session.outputNames[0]].data as Float32Array);
}

addEventListener("message", ({ data }: MessageEvent<Request>) => {
  if (data.type === "load") {
    load(data.modelUrl, data.cacheName).then(
      () => reply({ type: "ready" }),
      (problem) => {
        console.error(problem);
        reply({ type: "failed" });
      },
    );
    return;
  }
  hash(data.pixels).then(
    (values) => reply({ type: "hashed", id: data.id, values }),
    (problem) => {
      console.error(problem);
      reply({ type: "missed", id: data.id });
    },
  );
});
