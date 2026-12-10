import { test } from 'node:test';
import assert from 'node:assert/strict';

import { luminances, kmeansPalette, pickInks, sobel, findRegions } from '../Resources/Renderer/js/core/coverAnalysis.js';
import { bayer8, orderedDither } from '../Resources/Renderer/js/core/dither.js';

/** side×side image: left half colour A, right half colour B. */
const split = (side, a, b) => {
  const out = new Uint8ClampedArray(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) out.set([...(x < side / 2 ? a : b), 255], (y * side + x) * 4);
  return out;
};

test('the palette finds the colours that are there, most common first', () => {
  const img = split(20, [200, 30, 30], [20, 40, 220]);
  const palette = kmeansPalette(img, 3);
  assert.ok(palette.length >= 2);
  assert.ok(Math.abs(palette[0].weight - 0.5) < 0.01);
  const reds = palette.filter((c) => c.r > 150 && c.b < 80);
  const blues = palette.filter((c) => c.b > 150 && c.r < 80);
  assert.ok(reds.length && blues.length);
});

test('the palette is the same every time for the same picture', () => {
  const img = split(16, [10, 200, 90], [240, 220, 40]);
  assert.deepEqual(kmeansPalette(img, 4), kmeansPalette(img, 4));
  assert.deepEqual(kmeansPalette(new Uint8ClampedArray(0)), []);
});

test('two inks are always picked and they differ', () => {
  const inks = pickInks(kmeansPalette(split(16, [200, 30, 30], [30, 30, 200]), 4));
  assert.equal(inks.length, 2);
  assert.ok(Math.hypot(inks[0].r - inks[1].r, inks[0].g - inks[1].g, inks[0].b - inks[1].b) > 100);
  assert.equal(pickInks([]).length, 2);
  const single = pickInks([{ r: 120, g: 120, b: 120, weight: 1 }]);
  assert.equal(single.length, 2);
  assert.ok(single.every((c) => [c.r, c.g, c.b].every((v) => v >= 0 && v <= 255)));
});

test('the inks are chosen to reproduce the cover, not just to be vivid', () => {
  // A red/yellow cover needs red and yellow plates, not a dark blue stray.
  const img = new Uint8ClampedArray(20 * 20 * 4);
  for (let i = 0; i < 400; i++) img.set(i < 200 ? [225, 50, 40, 255] : (i < 330 ? [250, 210, 50, 255] : [40, 30, 120, 255]), i * 4);
  const [a, b] = pickInks(kmeansPalette(img, 4));
  const warm = (c) => c.r > 150;
  assert.ok(warm(a) || warm(b));
  assert.ok([a, b].some((c) => c.g > 120 && c.b < 140) || [a, b].some((c) => c.r > 200 && c.g < 90));
});

test('edges appear where brightness changes, and nowhere on a flat picture', () => {
  const flat = sobel(luminances(split(12, [90, 90, 90], [90, 90, 90])), 12, 12);
  assert.ok(flat.every((v) => v === 0));
  const edges = sobel(luminances(split(12, [0, 0, 0], [255, 255, 255])), 12, 12);
  assert.ok(edges[6 * 12 + 6] > 1);
  assert.equal(edges[6 * 12 + 2], 0);
});

test('regions box the busy area and ignore the flat rest', () => {
  const side = 48;
  const img = new Uint8ClampedArray(side * side * 4).fill(128);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const inBox = x >= 24 && x < 40 && y >= 8 && y < 24;
    const v = inBox ? ((x + y) % 2 ? 255 : 0) : 128;
    img.set([v, v, v, 255], (y * side + x) * 4);
  }
  const regions = findRegions(sobel(luminances(img), side, side), side, side);
  assert.ok(regions.length >= 1);
  const [top] = regions;
  assert.equal(top.score, 1);
  const overlaps = top.x < 40 / side && top.x + top.w > 24 / side && top.y < 24 / side && top.y + top.h > 8 / side;
  assert.ok(overlaps && top.x >= 0.4 && top.y + top.h <= 0.6, JSON.stringify(top));
  assert.deepEqual(findRegions(new Float32Array(48 * 48), 48, 48), []);
});

test('the Bayer matrix uses every threshold once and dithers to the right density', () => {
  const all = new Set();
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) all.add(bayer8(x, y));
  assert.equal(all.size, 64);
  assert.ok([...all].every((v) => v > 0 && v < 1));
  assert.equal(bayer8(9, 17), bayer8(1, 1));
  let lit = 0;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) lit += orderedDither(0.25, x, y) ? 1 : 0;
  assert.equal(lit, 16);
});
