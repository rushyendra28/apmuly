// Picks two legible colours for lyric text from a cover's own palette: a main ink and a brighter accent
// for the word being sung. Colours keep their hue but are moved to a lightness that reads on the background.

const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function rgbToHsl({ r, g, b }) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === R) h = ((G - B) / d) % 6;
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

export function hslToRgb({ h, s, l }) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round(clamp01(v + m) * 255));
}

const hueGap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) / 180;

/** The colour with the same hue, moved to a lightness that reads on a dark (or light) background. */
function adapt(color, light, boost = 0) {
  const { h, s } = rgbToHsl(color);
  return hslToRgb({ h, s: clamp01(Math.max(s, 0.35) + boost), l: light ? 0.27 - boost * 0.1 : 0.7 + boost * 0.12 });
}

/**
 * @param {{r: number, g: number, b: number, weight: number}[]} palette channels 0…255
 * @param {boolean} light whether the background is light
 * @returns {{ink: number[], accent: number[]}} [r, g, b] 0…255
 */
export function lyricColors(palette, light) {
  const usable = (palette ?? []).filter((c) => Number.isFinite(c?.r));
  if (usable.length === 0) return { ink: light ? [64, 42, 24] : [150, 225, 255], accent: light ? [176, 36, 58] : [255, 210, 90] };
  const scored = usable.map((c) => ({ c, hsl: rgbToHsl(c) }));
  const main = scored.reduce((a, b) => ((b.hsl.s + 0.2) * (b.c.weight || 0.1) > (a.hsl.s + 0.2) * (a.c.weight || 0.1) ? b : a));
  const other = scored
    .filter((e) => e !== main)
    .reduce((best, e) => {
      const score = (e.hsl.s + 0.1) * (0.3 + hueGap(e.hsl.h, main.hsl.h));
      return !best || score > best.score ? { e, score } : best;
    }, null);
  const accentHsl = other && hueGap(other.e.hsl.h, main.hsl.h) > 0.12 ? other.e.c : hslToRgb({ h: (main.hsl.h + 150) % 360, s: 0.8, l: 0.5 });
  return {
    ink: adapt(main.c, light),
    accent: adapt(Array.isArray(accentHsl) ? { r: accentHsl[0], g: accentHsl[1], b: accentHsl[2] } : accentHsl, light, 0.4),
  };
}
