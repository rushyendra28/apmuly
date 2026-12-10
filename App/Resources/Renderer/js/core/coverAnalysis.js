// Reads a cover (small RGBA copy) for the Press, Signal and Relief themes: its dominant colours, the
// two inks a print would use, edges, and the regions a vision system would box.

const dist2 = (a, b) => (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2;

/** Brightness of every pixel, 0…1. */
export function luminances(rgba) {
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = (0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2]) / 255;
  return out;
}

/**
 * The cover's dominant colours (k-means, deterministic), most common first.
 * @returns {{r: number, g: number, b: number, weight: number}[]} channels 0…255
 */
export function kmeansPalette(rgba, k = 5, iterations = 8) {
  const n = rgba.length / 4;
  if (n === 0) return [];
  const px = (i) => ({ r: rgba[i * 4], g: rgba[i * 4 + 1], b: rgba[i * 4 + 2] });
  // Farthest-first start from the average colour, so the same cover always gives the same palette.
  const mean = { r: 0, g: 0, b: 0 };
  for (let i = 0; i < n; i++) { const p = px(i); mean.r += p.r / n; mean.g += p.g / n; mean.b += p.b / n; }
  const centers = [];
  let anchor = mean;
  for (let c = 0; c < Math.min(k, n); c++) {
    let best = 0;
    let bestDist = -1;
    for (let i = 0; i < n; i += 3) {
      const d = dist2(px(i), anchor);
      if (d > bestDist) { bestDist = d; best = i; }
    }
    centers.push({ ...px(best), weight: 0 });
    anchor = centers[centers.length - 1];
    if (c === 0) anchor = centers[0];
  }
  const owner = new Int32Array(n);
  for (let it = 0; it < iterations; it++) {
    const sums = centers.map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
    for (let i = 0; i < n; i++) {
      const p = px(i);
      let best = 0;
      let bestDist = Infinity;
      centers.forEach((c, j) => { const d = dist2(p, c); if (d < bestDist) { bestDist = d; best = j; } });
      owner[i] = best;
      const s = sums[best];
      s.r += p.r; s.g += p.g; s.b += p.b; s.n += 1;
    }
    centers.forEach((c, j) => {
      const s = sums[j];
      c.weight = s.n / n;
      if (s.n) { c.r = s.r / s.n; c.g = s.g / s.n; c.b = s.b / s.n; }
    });
  }
  return centers.filter((c) => c.weight > 0).sort((a, b) => b.weight - a.weight);
}

const toLinear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const linearOf = ({ r, g, b }) => [toLinear(r), toLinear(g), toLinear(b)];
const boost = ({ r, g, b }, k) => {
  const m = (r + g + b) / 3;
  const up = (v) => Math.max(0, Math.min(255, m + (v - m) * k));
  return { r: up(r), g: up(g), b: up(b) };
};
const FIT_STEPS = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];

/** How well two inks printed on white reproduce one colour (lower is better), over every coverage mix. */
function fitError(target, i1, i2) {
  let best = Infinity;
  for (const a of FIT_STEPS) {
    for (const b of FIT_STEPS) {
      let e = 0;
      for (let k = 0; k < 3; k++) {
        const printed = (1 - a * (1 - i1[k])) * (1 - b * (1 - i2[k]));
        e += (Math.sqrt(printed) - Math.sqrt(target[k])) ** 2;
      }
      if (e < best) best = e;
    }
  }
  return best;
}

/**
 * The two spot inks a print of this cover would use: the pair (from the palette and punchier versions
 * of it) that reproduces the cover's colours best when overprinted. Always returns two usable colours.
 */
export function pickInks(palette) {
  const fallback = [{ r: 20, g: 60, b: 160 }, { r: 235, g: 70, b: 90 }];
  if (!palette.length) return fallback;
  const candidates = palette.flatMap((c) => [c, boost(c, 1.7)])
    .filter((c) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255 < 0.85);
  if (candidates.length < 2) {
    const first = candidates[0] ?? palette[0];
    return [first, { r: 255 - first.r * 0.5, g: first.g * 0.45, b: 255 - first.b * 0.35 }].map(({ r, g, b }) => ({ r, g, b }));
  }
  const targets = palette.map((c) => ({ lin: linearOf(c), weight: c.weight || 1 / palette.length }));
  const lin = candidates.map(linearOf);
  let best = null;
  let bestScore = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const score = targets.reduce((sum, t) => sum + t.weight * fitError(t.lin, lin[i], lin[j]), 0);
      if (score < bestScore) { bestScore = score; best = [candidates[i], candidates[j]]; }
    }
  }
  return best.map(({ r, g, b }) => ({ r: Math.round(r), g: Math.round(g), b: Math.round(b) }));
}

/** Edge strength (Sobel) per pixel; the border is zero. */
export function sobel(lum, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = -lum[i - w - 1] - 2 * lum[i - 1] - lum[i + w - 1] + lum[i - w + 1] + 2 * lum[i + 1] + lum[i + w + 1];
      const gy = -lum[i - w - 1] - 2 * lum[i - w] - lum[i - w + 1] + lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1];
      out[i] = Math.hypot(gx, gy);
    }
  }
  return out;
}

/**
 * Busy areas of the picture as boxes (like an object detector's), strongest first.
 * @returns {{x: number, y: number, w: number, h: number, score: number}[]} fractions of the image, y down
 */
export function findRegions(edges, w, h, { grid = 12, max = 5 } = {}) {
  const cell = new Float32Array(grid * grid);
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      let sum = 0;
      let count = 0;
      for (let y = Math.floor((gy * h) / grid); y < Math.floor(((gy + 1) * h) / grid); y++) {
        for (let x = Math.floor((gx * w) / grid); x < Math.floor(((gx + 1) * w) / grid); x++) { sum += edges[y * w + x]; count++; }
      }
      cell[gy * grid + gx] = count ? sum / count : 0;
    }
  }
  const mean = cell.reduce((a, b) => a + b, 0) / cell.length;
  const spread = Math.sqrt(cell.reduce((a, b) => a + (b - mean) ** 2, 0) / cell.length);
  const limit = mean + 0.6 * spread;
  const hot = Array.from(cell, (v) => v > limit && v > 0.02);
  const seen = new Array(cell.length).fill(false);
  const boxes = [];
  for (let start = 0; start < cell.length; start++) {
    if (!hot[start] || seen[start]) continue;
    const stack = [start];
    seen[start] = true;
    let [x0, y0, x1, y1, score, size] = [grid, grid, -1, -1, 0, 0];
    while (stack.length) {
      const i = stack.pop();
      const cx = i % grid;
      const cy = Math.floor(i / grid);
      x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
      score += cell[i];
      size += 1;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nx = cx + dx;
        const ny = cy + dy;
        const j = ny * grid + nx;
        if (nx >= 0 && ny >= 0 && nx < grid && ny < grid && hot[j] && !seen[j]) { seen[j] = true; stack.push(j); }
      });
    }
    boxes.push({ x: x0 / grid, y: y0 / grid, w: (x1 - x0 + 1) / grid, h: (y1 - y0 + 1) / grid, score: score / size * Math.sqrt(size) });
  }
  const top = boxes.sort((a, b) => b.score - a.score).slice(0, max);
  const best = top[0]?.score || 1;
  return top.map((b) => ({ ...b, score: b.score / best }));
}

/**
 * A brightness profile across the picture (left to right): the average brightness of each column,
 * smoothed and stretched to fill 0…1. Relief draws it as the ridge its lyrics stand on.
 */
export function columnProfile(lum, w, h, samples = 64) {
  const out = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x0 = Math.floor((i * w) / samples);
    const x1 = Math.max(x0 + 1, Math.floor(((i + 1) * w) / samples));
    let sum = 0;
    let count = 0;
    for (let x = x0; x < x1; x++) for (let y = 0; y < h; y++) { sum += lum[y * w + x]; count++; }
    out[i] = count ? sum / count : 0;
  }
  const smooth = out.map((v, i) => (out[Math.max(0, i - 1)] + v * 2 + out[Math.min(samples - 1, i + 1)]) / 4);
  const lo = Math.min(...smooth);
  const hi = Math.max(...smooth);
  return hi - lo < 1e-4 ? smooth.fill(0.5) : smooth.map((v) => (v - lo) / (hi - lo));
}
