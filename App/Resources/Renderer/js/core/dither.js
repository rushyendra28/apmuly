// Ordered (Bayer) dithering. The Press theme's shader uses the same formula.

const m2 = (x, y) => (2 * x + 3 * y) % 4;

/** Threshold in (0, 1) for pixel (x, y) from an 8×8 Bayer matrix; all 64 cells differ. */
export function bayer8(x, y) {
  const px = ((x % 8) + 8) % 8;
  const py = ((y % 8) + 8) % 8;
  const level = (shift) => m2((px >> shift) & 1, (py >> shift) & 1);
  return (level(0) * 16 + level(1) * 4 + level(2) + 0.5) / 64;
}

/** Whether a pixel of the given brightness (0…1) is lit. */
export const orderedDither = (value, x, y) => value > bayer8(x, y);
