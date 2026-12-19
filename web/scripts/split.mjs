// Railway's static hosting refuses any file over 25 MB, and the model and the ONNX runtime
// are bigger. After the build, this cuts every big file in out/ into parts and lists them in
// out/parts.json. The worker in src/lib/hash/dino.worker.ts joins them in the browser.

import { readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
const PART_BYTES = 16 * 1024 * 1024;

/** How many parts each split file has, by its path on the site. */
const parts = {};
for (const entry of await readdir(out, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const path = join(entry.parentPath, entry.name);
  if ((await stat(path)).size <= PART_BYTES) continue;
  const bytes = await readFile(path);
  const count = Math.ceil(bytes.length / PART_BYTES);
  for (let i = 0; i < count; i++) {
    await writeFile(`${path}.part${i}`, bytes.subarray(i * PART_BYTES, (i + 1) * PART_BYTES));
  }
  await rm(path);
  parts[`/${relative(out, path).split(sep).join("/")}`] = count;
}
await writeFile(join(out, "parts.json"), JSON.stringify(parts));
console.log("Split for hosting:", parts);
