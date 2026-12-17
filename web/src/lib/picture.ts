import { bytesToBits } from "./hash/bits";
import { toGray, type Gray } from "./hash/raster";

/** An image file, decoded and ready to hash. */
export interface Picture {
  name: string;
  url: string;
  width: number;
  height: number;
  byteSize: number;
  /** Decoded at up to WORKING_SIZE on the long side. */
  canvas: HTMLCanvasElement;
  gray: Gray;
  averageColor: [number, number, number];
  /** SHA-256 of the file itself. */
  digest: Uint8Array;
}

/** PDQ's reference code also shrinks to about this size before hashing. */
const WORKING_SIZE = 640;

export function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser can't draw to a canvas.");
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

export async function loadPicture(file: Blob, name: string): Promise<Picture> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const scale = Math.min(1, WORKING_SIZE / Math.max(width, height));
    const { canvas, context } = createCanvas(
      Math.max(1, Math.round(width * scale)),
      Math.max(1, Math.round(height * scale)),
    );
    // Transparent areas would otherwise hash as black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);

    const total = [0, 0, 0];
    for (let i = 0; i < pixels.data.length; i += 4) {
      total[0] += pixels.data[i];
      total[1] += pixels.data[i + 1];
      total[2] += pixels.data[i + 2];
    }
    const count = pixels.data.length / 4;

    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());

    return {
      name,
      url,
      width,
      height,
      byteSize: file.size,
      canvas,
      gray: toGray(pixels),
      // Whole numbers, as basic-phash.py does it.
      averageColor: [
        Math.floor(total[0] / count),
        Math.floor(total[1] / count),
        Math.floor(total[2] / count),
      ],
      digest: bytesToBits(new Uint8Array(digest)),
    };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(`Couldn't open ${name}. Try a PNG, JPG or WebP file.`);
  }
}
