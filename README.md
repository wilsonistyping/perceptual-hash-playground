# Perceptual Hash Playground

Compare how six hashing methods recognize altered copies of a picture: SHA-256, average color, aHash, dHash, pHash and PDQ.

- **Compare**: edit a picture, or pick another one, and see each method's fingerprint, distance and verdict, with a step-by-step view of how the selected method got there.
- **Search**: rank a library of copies, lookalikes and unrelated pictures against one original, and move the cutoff.
- **Stress test**: how often each method still recognizes 23 pictures after 14 kinds of edit, and how often it matches different pictures by mistake.

Everything runs in the browser. Uploaded pictures are never sent anywhere.

Live at https://perceptual-hash-playground.up.railway.app

## Structure

- `web/`: Next.js app, exported as static files
  - `src/lib/hash/`: the hash implementations
  - `src/lib/algorithms.ts`: the list of methods, their cutoffs and descriptions
  - `src/lib/edits.ts`: the edits a candidate can go through
- `scripts/fetch_library.py`: downloads the picture library
- `scripts/reference_hashes.py`: records what `imagehash` and `pdqhash` return, for the tests
- `basic-phash.py`, `test-images/`: the original experiment, average color from the command line

## Development

```bash
cd web
npm install
npm run dev      # http://localhost:3000
npm test         # hashes against imagehash and pdqhash
npm run build    # static site in web/out
```

## Deployment

Hosted as a static Website in the Railway project `perceptual-hash-playground`. Railway builds `web/` on each push and serves `web/out` from its edge. No container runs, and Railway doesn't bill static sites.

| Setting | `web` |
|---|---|
| Root directory | `/web` |
| Builder | Railpack |
| Watch paths | `/web/**` |

## Accuracy

`npm test` compares the TypeScript hashes with Python's [`imagehash`](https://github.com/JohannesBuchner/imagehash) and Meta's [`pdqhash`](https://github.com/faustomorales/pdqhash-python) on eight library pictures. aHash and dHash may differ by 1 bit of 64, pHash by 2 of 64 and PDQ by 4 of 256, because JPEG decoders round differently.

The cutoffs are starting points: 10 of 64 is a common rule of thumb for aHash, dHash and pHash, 31 of 256 is [Meta's suggestion for PDQ](https://github.com/facebook/ThreatExchange/tree/main/pdq), and 20 for average color is this project's own.

## Pictures

`web/src/lib/library.json` lists the author, license and source of each library picture. Most are public domain or CC0 from Wikimedia Commons; three are CC BY-SA. Three Mona Lisa variants come from `test-images/`, whose sources were not recorded.

## License

MIT for the code, see [LICENSE](./LICENSE). The pictures keep their own licenses.
