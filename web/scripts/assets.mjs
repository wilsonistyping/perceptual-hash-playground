// Puts DINOHash's model into public/. It is too big for Git, so this runs before dev,
// build and test, and does nothing once the file is in place.

import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");

// The 96-bit model from the DINOHash authors (MIT), pinned to one revision.
const MODEL = {
  url: "https://huggingface.co/proteus-photos/DINOHash/resolve/234c8b0ac526fd3a505aa4a3b42ae031799f0899/dinov2_vits14_reg_96bit_dynamic.onnx",
  sha256: "a36e158a27b655cd1f8888fa2d3c736f2ba0386dc6000f6ca762c1f3c72f332e",
  path: join(web, "public", "models", "dinohash-96.onnx"),
};

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function hasModel() {
  try {
    return sha256(await readFile(MODEL.path)) === MODEL.sha256;
  } catch {
    return false;
  }
}

if (!(await hasModel())) {
  console.log("Downloading the DINOHash model (89 MB)...");
  const response = await fetch(MODEL.url);
  if (!response.ok) throw new Error(`Model download failed: ${response.status} ${MODEL.url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sha256(bytes) !== MODEL.sha256) throw new Error("The downloaded model is not the pinned file.");
  await mkdir(dirname(MODEL.path), { recursive: true });
  await writeFile(`${MODEL.path}.part`, bytes);
  await rename(`${MODEL.path}.part`, MODEL.path);
}
