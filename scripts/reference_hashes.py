"""Record what the reference Python libraries say about some library pictures.

The web tests compare the TypeScript hashes against this file.

    uv run --python 3.12 --with imagehash --with pdqhash scripts/reference_hashes.py
"""

import json
from pathlib import Path

import imagehash
import numpy as np
import pdqhash
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = ROOT / "web" / "public" / "library"
OUT = ROOT / "web" / "src" / "lib" / "hash" / "reference.json"
NAMES = ["mona-lisa", "mona-lisa-closeup", "bedroom-amsterdam", "wave", "earthrise", "blue-marble", "rouen-met", "sunflowers-munich"]

hashes = {}
for name in NAMES:
    image = Image.open(LIBRARY / f"{name}.jpg").convert("RGB")
    pdq, _ = pdqhash.compute(np.array(image))
    hashes[name] = {
        "ahash": str(imagehash.average_hash(image)),
        "dhash": str(imagehash.dhash(image)),
        "phash": str(imagehash.phash(image)),
        # pdqhash lists bit 255 first; reverse it to read waves row by row.
        "pdq": "".join(str(int(bit)) for bit in pdq[::-1]),
    }

OUT.write_text(json.dumps(hashes, indent=2) + "\n", "utf-8")
