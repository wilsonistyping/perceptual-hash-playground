# Perceptual Hash Playground

Compare six ways to recognize an image after someone crops it, adds a caption or saves it at lower quality.

[Open the playground](https://perceptual-hash-playground.up.railway.app)

![Three of six methods recognize a compressed Mona Lisa with a sticker. The pHash grids highlight the 20 bits that changed.](./docs/screenshots/compare.png)

## Stack

Next.js, React, TypeScript and Tailwind CSS. The browser uses Canvas for image edits and Web Crypto for SHA-256. Uploaded images stay on your device.

## How it works

- **Compare** shows the fingerprints and match decisions for SHA-256, average color, aHash, dHash, pHash and PDQ. Select a bit to see which part of the image or pattern it represents.
- **Search** ranks images by distance from the original. Moving the cutoff reveals missed copies and false matches.
- **Stress test** measures how often each method recognizes 23 works after 14 edits and how often it mistakes a different image for the original.

## Structure

- [Components](./web/src/components/) contain the three views, controls and visualizations.
- [Hash functions](./web/src/lib/hash/) implement aHash, dHash, pHash and PDQ. The [method definitions](./web/src/lib/algorithms.ts) include the default cutoffs.
- [edits.ts](./web/src/lib/edits.ts) defines the image transformations and stress test presets.
- [fetch_library.py](./scripts/fetch_library.py) prepares the [image library](./web/public/library/). [reference_hashes.py](./scripts/reference_hashes.py) generates the [test fixtures](./web/src/lib/hash/reference.json).
- [basic-phash.py](./basic-phash.py) compares average colors in the original command-line experiment. Its sample images are in [test-images](./test-images/).

## Development

```sh
cd web
npm ci
npm run dev
```

The development server defaults to [localhost:3000](http://localhost:3000).

Run `npm test` from `web/` to compare the TypeScript implementations against Python’s ImageHash and pdqhash on eight images. The [tests](./web/src/lib/hash/bits.test.ts) allow for JPEG decoding differences of one bit for aHash and dHash, two for pHash and four for PDQ.

## Deployment

Railway hosts the static site. Run `npm run build` from `web/` and serve the contents of `web/out/`. The [Next.js configuration](./web/next.config.ts) enables static export.

## License

The [MIT license](./LICENSE) covers the code. Images retain their own licenses. The [library catalog](./web/src/lib/library.json) lists credits and licenses for 33 of the 36 images. Three Mona Lisa variants from `test-images/` have no recorded source.
