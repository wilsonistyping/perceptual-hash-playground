/** DINOHash looks at every picture squashed to this many pixels a side. */
export const DINO_SIDE = 224;

const MEAN = [0.485, 0.456, 0.406];
const DEVIATION = [0.229, 0.224, 0.225];

/**
 * The model's input for one 224×224 picture: all reds, then greens, then blues,
 * each scaled the way DINOv2 was trained to expect.
 */
export function toModelInput(rgba: Uint8ClampedArray): Float32Array {
  const area = DINO_SIDE * DINO_SIDE;
  const input = new Float32Array(3 * area);
  for (let i = 0; i < area; i++) {
    for (let channel = 0; channel < 3; channel++) {
      input[channel * area + i] = (rgba[i * 4 + channel] / 255 - MEAN[channel]) / DEVIATION[channel];
    }
  }
  return input;
}

/** One bit per feature: whether the model scored it at zero or above. */
export function signBits(values: Float32Array): Uint8Array {
  return Uint8Array.from(values, (value) => (value >= 0 ? 1 : 0));
}
