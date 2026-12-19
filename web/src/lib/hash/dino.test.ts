import { readFile } from "node:fs/promises";
import * as ort from "onnxruntime-web";
import sharp from "sharp";
import { expect, test } from "vitest";
import { differing } from "./bits";
import { DINO_SIDE, signBits, toModelInput } from "./dino";
import reference from "./reference-dinohash.json";

const session = readFile("public/models/dinohash-96.onnx").then((model) =>
  ort.InferenceSession.create(model),
);

async function dinoHash(name: string): Promise<Uint8Array> {
  const pixels = await sharp(`public/library/${name}.jpg`)
    .resize(DINO_SIDE, DINO_SIDE, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const input = new ort.Tensor(
    "float32",
    toModelInput(new Uint8ClampedArray(pixels)),
    [1, 3, DINO_SIDE, DINO_SIDE],
  );
  const { inputNames, outputNames } = await session;
  const output = await (await session).run({ [inputNames[0]]: input });
  return signBits(output[outputNames[0]].data as Float32Array);
}

// The authors' package shrinks pictures with a different filter than Sharp or a browser
// canvas, which tips a few features that score near zero. A wrong channel order or
// scaling would change dozens.
for (const [name, expected] of Object.entries(reference)) {
  test(`${name} matches the DINOHash authors' package`, async () => {
    const bits = await dinoHash(name);
    expect(bits).toHaveLength(96);
    expect(differing(bits, Uint8Array.from([...expected].map(Number)))).toBeLessThanOrEqual(4);
  }, 30_000);
}
