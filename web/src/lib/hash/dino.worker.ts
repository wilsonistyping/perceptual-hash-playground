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

/** The model's bytes, kept in the browser's cache after the first download. */
async function fetchModel(url: string, cacheName: string): Promise<Uint8Array> {
  // Cache storage only exists on secure pages.
  const cache = "caches" in self ? await caches.open(cacheName) : null;
  const response = (await cache?.match(url)) ?? (await fetch(url));
  if (!response.ok || !response.body) throw new Error(`Model request failed: ${response.status}`);

  const chunks: Uint8Array[] = [];
  let loaded = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    reply({ type: "progress", loaded });
  }
  const bytes = new Uint8Array(loaded);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  if (cache && !(await cache.match(url))) await cache.put(url, new Response(bytes.slice()));
  return bytes;
}

async function load(modelUrl: string, cacheName: string) {
  const model = await fetchModel(modelUrl, cacheName);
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
