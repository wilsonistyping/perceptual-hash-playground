import { expect, test } from "vitest";
import sharp from "sharp";
import { averageHash, bitsToHex, differenceHash, differing, pdqHash, perceptualHash } from "./bits";
import { otherOrientations, toGray, type Gray } from "./raster";
import reference from "./reference.json";

async function load(name: string): Promise<Gray> {
  const { data, info } = await sharp(`public/library/${name}.jpg`)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return toGray({ width: info.width, height: info.height, data: new Uint8ClampedArray(data) });
}

const hexBits = (hex: string) =>
  Uint8Array.from([...hex].flatMap((c) => [...parseInt(c, 16).toString(2).padStart(4, "0")].map(Number)));

// JPEG decoders round differently, which can tip an answer that sits on the line.
// pHash and PDQ split at the median, so there one tipped answer always tips a second.
for (const [name, expected] of Object.entries(reference)) {
  test(`${name} matches imagehash and pdqhash`, async () => {
    const gray = await load(name);
    const gaps = {
      ahash: differing(averageHash(gray).bits, hexBits(expected.ahash)),
      dhash: differing(differenceHash(gray).bits, hexBits(expected.dhash)),
      phash: differing(perceptualHash(gray).bits, hexBits(expected.phash)),
      pdq: differing(pdqHash(gray).bits, Uint8Array.from([...expected.pdq].map(Number))),
    };
    expect(gaps.ahash).toBeLessThanOrEqual(1);
    expect(gaps.dhash).toBeLessThanOrEqual(1);
    expect(gaps.phash).toBeLessThanOrEqual(2);
    expect(gaps.pdq).toBeLessThanOrEqual(4);
  });
}

test("hex reads the most significant bit first", () => {
  expect(bitsToHex(Uint8Array.from([1, 0, 0, 0, 0, 0, 0, 1]))).toBe("81");
});

test("a mirrored picture is found by its mirrored orientation", async () => {
  const gray = await load("mona-lisa");
  const [mirrored] = otherOrientations(gray);
  expect(mirrored.name).toBe("mirrored");
  const original = perceptualHash(gray).bits;
  expect(differing(original, perceptualHash(mirrored.image).bits)).toBeGreaterThan(20);
  const back = otherOrientations(mirrored.image)[0].image;
  expect(differing(original, perceptualHash(back).bits)).toBe(0);
});
