import { createCanvas, loadPicture, type Picture } from "./picture";

export interface Edit {
  /** Percent of each side trimmed away in total, keeping the middle. */
  crop: number;
  /** Degrees, zoomed in so no corners show. */
  tilt: number;
  turn: 0 | 90 | 180 | 270;
  mirror: boolean;
  blackAndWhite: boolean;
  /** Percent lighter or darker. */
  brightness: number;
  sticker: boolean;
  caption: boolean;
  screenshot: boolean;
  /** Percent of the original size. */
  size: number;
  /** Blur radius in pixels at the working size. */
  blur: number;
  /** 5 to 95; 100 leaves the picture uncompressed. */
  jpeg: number;
}

export const NO_EDIT: Edit = {
  crop: 0,
  tilt: 0,
  turn: 0,
  mirror: false,
  blackAndWhite: false,
  brightness: 0,
  sticker: false,
  caption: false,
  screenshot: false,
  size: 100,
  blur: 0,
  jpeg: 100,
};

export function isUntouched(edit: Edit): boolean {
  return (Object.keys(NO_EDIT) as (keyof Edit)[]).every((key) => edit[key] === NO_EDIT[key]);
}

export function describeEdit(edit: Edit): string {
  const parts = [
    edit.crop > 0 && `Cropped ${edit.crop}%`,
    edit.tilt > 0 && `Tilted ${edit.tilt}°`,
    edit.turn > 0 && `Turned ${edit.turn}°`,
    edit.mirror && "Mirrored",
    edit.blackAndWhite && "Black and white",
    edit.brightness > 0 && `${edit.brightness}% lighter`,
    edit.brightness < 0 && `${-edit.brightness}% darker`,
    edit.sticker && "Sticker",
    edit.caption && "Caption",
    edit.screenshot && "Screenshot",
    edit.size < 100 && `${edit.size}% size`,
    edit.blur > 0 && `Blur ${edit.blur}`,
    edit.jpeg < 100 && `JPEG ${edit.jpeg}`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Same file";
}

/** Ways a picture commonly changes as it gets reposted. */
export const REPOSTS: { id: string; label: string; edit: Edit }[] = [
  { id: "jpeg", label: "Heavy JPEG", edit: { ...NO_EDIT, jpeg: 10 } },
  { id: "small", label: "Shrunk to 20%", edit: { ...NO_EDIT, size: 20 } },
  { id: "blur", label: "Blurred", edit: { ...NO_EDIT, blur: 6 } },
  { id: "bright", label: "40% lighter", edit: { ...NO_EDIT, brightness: 40 } },
  { id: "bw", label: "Black and white", edit: { ...NO_EDIT, blackAndWhite: true } },
  { id: "sticker", label: "Sticker added", edit: { ...NO_EDIT, sticker: true } },
  { id: "caption", label: "Caption added", edit: { ...NO_EDIT, caption: true } },
  { id: "crop10", label: "Cropped 10%", edit: { ...NO_EDIT, crop: 10 } },
  { id: "crop30", label: "Cropped 30%", edit: { ...NO_EDIT, crop: 30 } },
  { id: "tilt", label: "Tilted 5°", edit: { ...NO_EDIT, tilt: 5 } },
  { id: "screenshot", label: "Phone screenshot", edit: { ...NO_EDIT, screenshot: true } },
  { id: "mirror", label: "Mirrored", edit: { ...NO_EDIT, mirror: true } },
  { id: "turn", label: "Quarter turn", edit: { ...NO_EDIT, turn: 90 } },
  {
    id: "repost",
    label: "Cropped, captioned, JPEG",
    edit: { ...NO_EDIT, crop: 10, caption: true, jpeg: 25 },
  },
];

type Surface = ReturnType<typeof createCanvas>;

function cropAndTurn(source: HTMLCanvasElement, edit: Edit): Surface {
  const keep = 1 - edit.crop / 100;
  const w = Math.max(8, Math.round(source.width * keep));
  const h = Math.max(8, Math.round(source.height * keep));
  const sideways = edit.turn % 180 !== 0;
  const surface = createCanvas(sideways ? h : w, sideways ? w : h);
  const { context, canvas } = surface;

  const tilt = (edit.tilt * Math.PI) / 180;
  const ratio = Math.max(w / h, h / w);
  const zoom = Math.cos(tilt) + ratio * Math.sin(tilt);

  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((edit.turn * Math.PI) / 180);
  context.scale(edit.mirror ? -1 : 1, 1);
  context.rotate(tilt);
  context.scale(zoom, zoom);
  if (tilt === 0) {
    const x = Math.round((source.width - w) / 2);
    const y = Math.round((source.height - h) / 2);
    context.drawImage(source, x, y, w, h, -w / 2, -h / 2, w, h);
  } else {
    context.beginPath();
    context.rect(-w / 2, -h / 2, w, h);
    context.clip();
    context.drawImage(source, -source.width / 2, -source.height / 2);
  }
  context.resetTransform();
  return surface;
}

function adjustColor({ canvas, context }: Surface, edit: Edit) {
  if (!edit.blackAndWhite && edit.brightness === 0) return;
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = pixels;
  const gain = 1 + edit.brightness / 100;
  for (let i = 0; i < data.length; i += 4) {
    if (edit.blackAndWhite) {
      const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      data[i] = data[i + 1] = data[i + 2] = gray;
    }
    data[i] *= gain;
    data[i + 1] *= gain;
    data[i + 2] *= gain;
  }
  context.putImageData(pixels, 0, 0);
}

function addSticker({ canvas, context }: Surface) {
  const r = Math.min(canvas.width, canvas.height) * 0.17;
  const x = canvas.width - r * 1.35;
  const y = canvas.height - r * 1.35;
  const disc = (cx: number, cy: number, radius: number, color: string) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.fill();
  };
  disc(x, y, r, "#ffcf33");
  disc(x - r * 0.35, y - r * 0.2, r * 0.12, "#3a2a00");
  disc(x + r * 0.35, y - r * 0.2, r * 0.12, "#3a2a00");
  context.strokeStyle = "#3a2a00";
  context.lineWidth = r * 0.12;
  context.lineCap = "round";
  context.beginPath();
  context.arc(x, y + r * 0.05, r * 0.52, Math.PI * 0.15, Math.PI * 0.85);
  context.stroke();
}

function addCaption({ canvas }: Surface): Surface {
  const bar = Math.round(canvas.height * 0.16);
  const surface = createCanvas(canvas.width, canvas.height + bar);
  const { context } = surface;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, bar);
  context.fillStyle = "#111";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${Math.round(Math.min(bar * 0.42, canvas.width * 0.09))}px Arial, sans-serif`;
  context.fillText("wait for it", canvas.width / 2, bar / 2);
  context.drawImage(canvas, 0, bar);
  return surface;
}

function addPhoneFrame({ canvas }: Surface): Surface {
  const width = 360;
  const height = 720;
  const surface = createCanvas(width, height);
  const { context } = surface;
  context.fillStyle = "#0c0c0d";
  context.fillRect(0, 0, width, height);

  const scale = Math.min(width / canvas.width, 500 / canvas.height);
  const w = canvas.width * scale;
  const h = canvas.height * scale;
  const top = Math.round(100 + (500 - h) / 2);
  context.drawImage(canvas, (width - w) / 2, top, w, h);

  const bar = (x: number, y: number, length: number, thickness: number, color: string) => {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, length, thickness, thickness / 2);
    context.fill();
  };
  bar(20, 16, 40, 9, "#e8e8e8");
  bar(300, 16, 40, 9, "#e8e8e8");
  bar(16, top - 42, 30, 30, "#6b6b70");
  bar(56, top - 32, 110, 10, "#d4d4d8");
  bar(16, top + h + 16, 24, 24, "#d4d4d8");
  bar(52, top + h + 16, 24, 24, "#d4d4d8");
  bar(88, top + h + 16, 24, 24, "#d4d4d8");
  bar(16, top + h + 54, 210, 10, "#8e8e93");
  return surface;
}

function blur({ canvas, context }: Surface, radius: number) {
  const { width, height } = canvas;
  const pixels = context.getImageData(0, 0, width, height);
  let from = new Float32Array(pixels.data);
  let to = new Float32Array(from.length);

  // Three box blurs in each direction come out close to a Gaussian.
  const pass = (count: number, length: number, stride: number, step: number) => {
    for (let line = 0; line < count; line++) {
      for (let channel = 0; channel < 4; channel++) {
        const start = line * stride + channel;
        const at = (i: number) => from[start + Math.min(length - 1, Math.max(0, i)) * step];
        let sum = 0;
        for (let i = -radius; i <= radius; i++) sum += at(i);
        for (let i = 0; i < length; i++) {
          to[start + i * step] = sum / (radius * 2 + 1);
          sum += at(i + radius + 1) - at(i - radius);
        }
      }
    }
    [from, to] = [to, from];
  };
  for (let i = 0; i < 3; i++) {
    pass(height, width, width * 4, 4);
    pass(width, height, 4, width * 4);
  }
  pixels.data.set(from);
  context.putImageData(pixels, 0, 0);
}

function shrink({ canvas }: Surface, percent: number): Surface {
  const surface = createCanvas(
    Math.max(8, Math.round((canvas.width * percent) / 100)),
    Math.max(8, Math.round((canvas.height * percent) / 100)),
  );
  surface.context.drawImage(canvas, 0, 0, surface.canvas.width, surface.canvas.height);
  return surface;
}

export async function applyEdit(original: Picture, edit: Edit): Promise<Picture> {
  const name = describeEdit(edit);
  if (isUntouched(edit)) {
    return loadPicture(await (await fetch(original.url)).blob(), name);
  }

  let surface = cropAndTurn(original.canvas, edit);
  adjustColor(surface, edit);
  if (edit.sticker) addSticker(surface);
  if (edit.caption) surface = addCaption(surface);
  if (edit.screenshot) surface = addPhoneFrame(surface);
  if (edit.blur > 0) blur(surface, edit.blur);
  if (edit.size < 100) surface = shrink(surface, edit.size);

  const { canvas } = surface;
  const file = await new Promise<Blob | null>((resolve) =>
    edit.jpeg < 100
      ? canvas.toBlob(resolve, "image/jpeg", edit.jpeg / 100)
      : canvas.toBlob(resolve, "image/png"),
  );
  if (!file) throw new Error("Couldn't save the edited picture.");
  return loadPicture(file, name);
}
