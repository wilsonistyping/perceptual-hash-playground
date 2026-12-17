"""Download the playground's picture library from Wikimedia Commons.

Writes web/public/library/*.jpg and web/src/lib/library.json. Every picture
belongs to a `work` (the thing depicted). Two files of the same work are copies
of each other; works sharing a `series` are lookalikes: alike, but not the same.

    python scripts/fetch_library.py
"""

import html
import io
import json
import re
import time
import urllib.parse
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "public" / "library"
MANIFEST = ROOT / "web" / "src" / "lib" / "library.json"
MAX_SIDE = 640
# Commons entries whose author field is broken HTML.
AUTHORS = {"Domestic shorthair cat portrait in grass.jpg": "Marko Milivojevic, Pixnio"}
HEADERS = {"User-Agent": "perceptual-hash-playground-library/1.0"}

# id, title, note, work, series, source (Commons file name, or a path in this repo)
PICTURES = [
    ("mona-lisa", "Mona Lisa", "Louvre", "mona-lisa", "mona-lisa", "Mona Lisa, by Leonardo da Vinci, from C2RMF retouched.jpg"),
    ("mona-lisa-natural", "Mona Lisa", "Color-corrected scan", "mona-lisa", "mona-lisa", "Mona Lisa, by Leonardo da Vinci, from C2RMF natural color.jpg"),
    ("mona-lisa-contrast", "Mona Lisa", "High-contrast scan", "mona-lisa", "mona-lisa", "test-images/mona-lisa-2.webp"),
    ("mona-lisa-smoothed", "Mona Lisa", "Smoothed, saturated", "mona-lisa", "mona-lisa", "test-images/mona-lisa-smoothed-saturated.jpg"),
    ("mona-lisa-closeup", "Mona Lisa", "Close crop", "mona-lisa", "mona-lisa", "test-images/mona-lisa-cropped.jpg"),
    ("mona-lisa-moustache", "Mona Lisa", "Moustache drawn on", "mona-lisa", "mona-lisa", "Mona Lisa, by Leonardo da Vinci, from C2RMF retouched reduced 50% with moustache and Beard.png"),
    ("mona-lisa-glass", "Mona Lisa", "Photographed in the gallery", "mona-lisa", "mona-lisa", "The Mona Lisa behind glass.jpg"),
    ("mona-lisa-prado", "Mona Lisa", "Prado workshop copy", "mona-lisa-prado", "mona-lisa", "Gioconda (copia del Museo del Prado restaurada).jpg"),
    ("mona-lisa-isleworth", "Isleworth Mona Lisa", "Disputed earlier version", "mona-lisa-isleworth", "mona-lisa", "The Isleworth Mona Lisa.jpg"),
    ("bedroom-amsterdam", "The Bedroom", "First version, Amsterdam", "bedroom-1", "bedroom", "Vincent van Gogh - De slaapkamer - Google Art Project.jpg"),
    ("bedroom-chicago", "The Bedroom", "Second version, Chicago", "bedroom-2", "bedroom", "Vincent van Gogh - The Bedroom - Google Art Project.jpg"),
    ("bedroom-paris", "The Bedroom", "Third version, Paris", "bedroom-3", "bedroom", "Vincent van Gogh - Van Gogh's Bedroom in Arles - Google Art Project.jpg"),
    ("sunflowers-london", "Sunflowers", "London", "sunflowers-london", "sunflowers", "Vincent van Gogh - Sunflowers (1888, National Gallery London).jpg"),
    ("sunflowers-london-scan", "Sunflowers", "London, older scan", "sunflowers-london", "sunflowers", "Vincent Willem van Gogh 127.jpg"),
    ("sunflowers-munich", "Sunflowers", "Munich", "sunflowers-munich", "sunflowers", "Vincent Willem van Gogh 128.jpg"),
    ("rouen-met", "Rouen Cathedral", "The Portal, New York", "rouen-met", "rouen", "Rouen Cathedral- The Portal (Sunlight) MET DT2185.jpg"),
    ("rouen-met-scan", "Rouen Cathedral", "The Portal, older scan", "rouen-met", "rouen", "Claude Monet - Rouen Cathedral - The Portal (Sunlight).jpg"),
    ("rouen-washington", "Rouen Cathedral", "West Façade, Washington", "rouen-nga", "rouen", "Claude Monet, Rouen Cathedral, West Façade, Sunlight, 1894, NGA 46654.jpg"),
    ("wave", "The Great Wave", "19th-century print", "wave", "wave", "Tsunami by hokusai 19th century.jpg"),
    ("wave-met", "The Great Wave", "Another print, New York", "wave", "wave", "「富嶽三十六景 神奈川沖浪裏」-Under the Wave off Kanagawa (Kanagawa oki nami ura), or The Great Wave, from the series Thirty-six Views of Mount Fuji (Fugaku sanjūrokkei) MET DP141042.jpg"),
    ("earthrise", "Earthrise", "As published", "earthrise", "earthrise", "NASA-Apollo8-Dec24-Earthrise.jpg"),
    ("earthrise-scan", "Earthrise", "Another scan", "earthrise", "earthrise", "AS08-14-2383.jpg"),
    ("blue-marble", "The Blue Marble", "As published", "blue-marble", "blue-marble", "The Blue Marble (remastered).jpg"),
    ("blue-marble-original", "The Blue Marble", "As shot: south up, uncropped", "blue-marble", "blue-marble", "Apollo 17 Blue Marble original orientation (AS17-148-22727).jpg"),
    ("migrant-mother", "Migrant Mother", "Library of Congress", "migrant-mother", "migrant-mother", "Migrant Mother (LOC fsa.8b29516).jpg"),
    ("migrant-mother-color", "Migrant Mother", "Colorized", "migrant-mother", "migrant-mother", "Migrant-mother-02 photographie originale colorisée (crop).jpg"),
    ("pearl-earring", "Girl with a Pearl Earring", "Vermeer", "pearl-earring", "pearl-earring", "1665 Girl with a Pearl Earring.jpg"),
    ("pearl-earring-scan", "Girl with a Pearl Earring", "Older scan", "pearl-earring", "pearl-earring", "Girl with a Pearl Earring.jpg"),
    ("starry-night", "Starry Night Over the Rhône", "Van Gogh", "starry-night", "starry-night", "Vincent van Gogh - Starry Night - Google Art Project.jpg"),
    ("wanderer", "Wanderer above the Sea of Fog", "Friedrich", "wanderer", "wanderer", "Caspar David Friedrich - Wanderer above the Sea of Fog.jpeg"),
    ("las-meninas", "Las Meninas", "Velázquez", "las-meninas", "las-meninas", "Las Meninas, by Diego Velázquez, from Prado in Google EarthFXD.jpg"),
    ("wheatstacks", "Wheatstacks", "Monet", "wheatstacks", "wheatstacks", "Claude Monet (French - Wheatstacks, Snow Effect, Morning - Google Art Project.jpg"),
    ("tabby", "Tabby cat", "Photograph", "tabby", "tabby", "Tabby cat with blue eyes-3336579.jpg"),
    ("grass-cat", "Shorthair cat", "Photograph", "grass-cat", "grass-cat", "Domestic shorthair cat portrait in grass.jpg"),
    ("frontenac", "Château Frontenac", "Photograph", "frontenac", "frontenac", "Chateau Frontenac illuminated at night in Quebec City.jpg"),
    ("hong-kong", "Hong Kong in a typhoon", "Photograph", "hong-kong", "hong-kong", "Hong Kong skyscrapers in a night of typhoon.jpg"),
]


def get(url):
    for wait in (3, 20, 60, 120):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS)) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code != 429:
                raise
    raise RuntimeError(f"Still rate limited: {url}")


def plain(markup):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(markup))).strip()


def from_commons(name):
    query = urllib.parse.urlencode({
        "action": "query", "format": "json", "titles": f"File:{name}", "prop": "imageinfo",
        "iiprop": "url|extmetadata", "iiurlwidth": 960,
        "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl",
    })
    data = json.loads(get(f"https://commons.wikimedia.org/w/api.php?{query}"))
    info = next(iter(data["query"]["pages"].values()))["imageinfo"][0]
    meta = {key: plain(value["value"]) for key, value in info["extmetadata"].items()}
    credit = {
        "source": info["descriptionurl"],
        "license": meta.get("LicenseShortName", ""),
        "licenseUrl": meta.get("LicenseUrl"),
        "author": AUTHORS.get(name, meta.get("Artist", "")),
    }
    return get(info["thumburl"]), credit


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = []
    previous = {}
    if MANIFEST.exists():
        previous = {entry["id"]: entry for entry in json.loads(MANIFEST.read_text("utf-8"))}

    for id_, title, note, work, series, source in PICTURES:
        path = OUT / f"{id_}.jpg"
        if path.exists() and id_ in previous:
            kept = {k: previous[id_][k] for k in ("width", "height", "credit")}
        else:
            if source.startswith("test-images/"):
                raw, credit = (ROOT / source).read_bytes(), None
            else:
                raw, credit = from_commons(source)
            image = Image.open(io.BytesIO(raw)).convert("RGB")
            image.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
            image.save(path, quality=88)
            kept = {"width": image.width, "height": image.height, "credit": credit}
            print(id_, image.size, credit and credit["license"], flush=True)
        manifest.append({"id": id_, "title": title, "note": note, "work": work, "series": series, **kept})
        MANIFEST.parent.mkdir(parents=True, exist_ok=True)
        MANIFEST.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf-8")


if __name__ == "__main__":
    main()
