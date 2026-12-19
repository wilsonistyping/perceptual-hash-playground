// Record what the DINOHash authors' own Node package says about some library pictures.
// The web tests compare our handling of the model against this file.
//
// The package is not a dependency. In an empty folder:
//
//     npm install @proteus-labs/dinohash@1.5.0
//     node <this repository>/scripts/reference_dinohash.mjs
//
// Run `npm run assets` in web/ first, so the model is there.

import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const library = join(root, "web", "public", "library");
const model = join(root, "web", "public", "models", "dinohash-96.onnx");
const out = join(root, "web", "src", "lib", "hash", "reference-dinohash.json");
const names = ["mona-lisa", "mona-lisa-closeup", "bedroom-amsterdam", "wave", "earthrise", "blue-marble", "rouen-met", "sunflowers-munich"];

const { loadModel, hash } = createRequire(join(process.cwd(), "package.json"))("@proteus-labs/dinohash");
const session = await loadModel(model);
const hashes = await hash(session, names.map((name) => join(library, `${name}.jpg`)));

writeFileSync(
  out,
  JSON.stringify(Object.fromEntries(names.map((name, i) => [name, hashes[i].map(Number).join("")])), null, 2) + "\n",
  "utf-8",
);
