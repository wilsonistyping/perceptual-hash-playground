# Perceptual Hash Playground

Compare seven image-fingerprinting methods in the browser to see which still recognize an image after crops, captions and recompression.

[Open the playground](https://perceptual-hash-playground.up.railway.app)

![Compare view testing a captioned JPEG quality 25 Mona Lisa: of seven methods, aHash and DINOHash carry green match marks, and the open DINOHash panel shows a distance of 12 of 96 under a cutoff of 20.](./docs/screenshots/compare.png)

## Stack

Next.js 16, React 19, TypeScript and Tailwind CSS 4. Hashing runs entirely in the browser: Web Crypto hashes raw file bytes for SHA-256 while Canvas 2D decodes working images up to 640 px on the long side for edits and visual fingerprints, so uploads never leave your device. DINOHash's 89 MB model downloads only on request and runs in a Web Worker through ONNX Runtime Web, on WebGPU where the browser has it and WebAssembly otherwise. Vitest and Sharp run the hash tests; Python scripts build the library and reference fixtures.

## How it works

- **Compare** gives SHA-256, average color, aHash, dHash, pHash, PDQ and DINOHash a green or red mark each for match or no match. Opening a method puts its distance on a scale with the cutoff and the middle 90% of distances between unrelated library images, then shows every step from picture to fingerprint. Pointer or arrow-key selection on any fingerprint bit highlights the matching image region or frequency wave on both pictures.
- **Search** plots copies, lookalikes and unrelated library images in separate lanes ranked by distance; moving the cutoff immediately flags missed copies and false matches.
- **Stress test** applies 14 edit presets to 23 distinct works from the 36-image library (counting multi-scan works once) alongside lookalike and unrelated false-match rates. Clicking any edit cell opens Compare with that method and edit loaded, preserving cutoffs across views.

## Structure

- [Components](./web/src/components/) implement the three views, canvas bit grids, trace inspectors and cutoff controls.
- [Hash functions](./web/src/lib/hash/) implement aHash, dHash, pHash and PDQ in TypeScript; the [method definitions](./web/src/lib/algorithms.ts) pair them with SHA-256, average color, DINOHash and default cutoffs.
- [model.ts](./web/src/lib/model.ts) loads the [DINOHash](https://arxiv.org/abs/2503.11195) model and queues pictures for the [worker](./web/src/lib/hash/dino.worker.ts) that runs it; [assets.mjs](./web/scripts/assets.mjs) downloads the model, which is not in Git.
- [edits.ts](./web/src/lib/edits.ts) defines the Canvas image edits and the 14 stress-test presets.
- [fetch_library.py](./scripts/fetch_library.py) prepares the [image library](./web/public/library/); [reference_hashes.py](./scripts/reference_hashes.py) generates the [test fixtures](./web/src/lib/hash/reference.json).
- [basic-phash.py](./basic-phash.py) is the earlier command-line average-color experiment, using samples in [test-images](./test-images/).

## Development

```sh
cd web
npm ci
npm run dev
```

The development server defaults to [localhost:3000](http://localhost:3000). Its first start downloads the DINOHash model from Hugging Face into `web/public/models/`.

Run `npm test` from `web/` to compare the TypeScript implementations against Python's ImageHash and pdqhash on eight images. The [tests](./web/src/lib/hash/bits.test.ts) allow for JPEG decoding differences of one bit for aHash and dHash, two for pHash and four for PDQ. The [DINOHash test](./web/src/lib/hash/dino.test.ts) runs the model on the same images and allows four bits against the authors' Node package, which resizes with a different filter.

## Deployment

Railway hosts the static site. Run `npm run build` from `web/` and serve `web/out/`, which is about 122 MB with the model. Railway refuses files over 25 MB, so the build [splits](./web/scripts/split.mjs) the model and the ONNX runtime into 16 MB parts that the browser joins. The [Next.js configuration](./web/next.config.ts) enables static export.

## License

The [MIT license](./LICENSE) covers the code. The DINOHash model is MIT-licensed by its authors. Images retain their own licenses. The [library catalog](./web/src/lib/library.json) lists credits and licenses for 33 of the 36 images; three Mona Lisa variants from `test-images/` have no recorded source.
