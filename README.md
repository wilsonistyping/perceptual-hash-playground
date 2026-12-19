# Perceptual Hash Playground

Test which of six fingerprinting methods still recognize a picture after cropping, captioning or JPEG compression.

[Open the playground](https://perceptual-hash-playground.up.railway.app)

![Compare showing the Mona Lisa, a captioned copy and their pHash fingerprints.](./docs/screenshots/compare.png)

## Stack

Next.js 16, React 19, TypeScript and Tailwind CSS 4. Uploaded pictures stay in your browser. Web Crypto computes SHA-256 from the file bytes. Canvas 2D handles edits and visual fingerprints at up to 640 px on the long side. Vitest and Sharp run the hash tests. Python scripts build the library and reference fixtures.

## How it works

- **Compare** starts with Picture 2 linked to Picture 1. Edit Picture 2 or choose a different picture. Each method reports a match when the distance is at or below its cutoff. Select a bit with the pointer or arrow keys. For aHash and dHash that outlines the bit's region in both pictures and magnifies it. For pHash and PDQ it shows the bit's pattern, which Overlay lays over both pictures.
- **Search** checks Picture 1 against edited copies and the library. Hover over or focus a result to locate it on the distance plot. Changing the cutoff updates matches, missed copies and false matches.
- **Stress test** runs 14 edits on 23 distinct works from the 36-picture library. It also compares pairs of library pictures, including other scans of the same work, lookalikes and unrelated pictures. Select an edit cell to open that method and edit in Compare. All three views share cutoffs.

## Structure

- [Components](./web/src/components/) implement the three views, canvas bit grids, trace inspectors and cutoff controls.
- [Hash functions](./web/src/lib/hash/) implement aHash, dHash, pHash and PDQ in TypeScript. The [method definitions](./web/src/lib/algorithms.ts) pair them with SHA-256, average color and default cutoffs.
- [edits.ts](./web/src/lib/edits.ts) defines the Canvas image edits and the 14 stress-test presets.
- [fetch_library.py](./scripts/fetch_library.py) prepares the [image library](./web/public/library/). [reference_hashes.py](./scripts/reference_hashes.py) generates the [test fixtures](./web/src/lib/hash/reference.json).
- [basic-phash.py](./basic-phash.py) is the earlier command-line average-color experiment, using samples in [test-images](./test-images/).

## Development

```sh
cd web
npm ci
npm run dev
```

The development server defaults to [localhost:3000](http://localhost:3000).

Run `npm test` from `web/` to compare the TypeScript implementations against Python's ImageHash and pdqhash on eight images. The [tests](./web/src/lib/hash/bits.test.ts) allow for JPEG decoding differences of one bit for aHash and dHash, two for pHash and four for PDQ.

## Deployment

Railway hosts the static site. Run `npm run build` from `web/` and serve `web/out/`. The [Next.js configuration](./web/next.config.ts) enables static export.

## License

The [MIT license](./LICENSE) covers the code. Images retain their own licenses. The [library catalog](./web/src/lib/library.json) lists credits and licenses for 33 of the 36 images. Three Mona Lisa variants from `test-images/` have no recorded source.
