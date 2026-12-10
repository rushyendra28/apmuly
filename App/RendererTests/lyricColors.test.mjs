import test from 'node:test';
import assert from 'node:assert/strict';
import { lyricColors, rgbToHsl } from '../Resources/Renderer/js/core/lyricColors.js';

const palette = [
  { r: 30, g: 20, b: 80, weight: 0.5 },
  { r: 200, g: 70, b: 120, weight: 0.3 },
  { r: 250, g: 190, b: 90, weight: 0.2 },
];

test('ink is light on a dark background and dark on a light one', () => {
  assert.ok(rgbToHsl({ r: lyricColors(palette, false).ink[0], g: lyricColors(palette, false).ink[1], b: lyricColors(palette, false).ink[2] }).l > 0.55);
  const light = lyricColors(palette, true).ink;
  assert.ok(rgbToHsl({ r: light[0], g: light[1], b: light[2] }).l < 0.4);
});

test('accent differs in hue from the ink', () => {
  const { ink, accent } = lyricColors(palette, false);
  const a = rgbToHsl({ r: ink[0], g: ink[1], b: ink[2] }).h;
  const b = rgbToHsl({ r: accent[0], g: accent[1], b: accent[2] }).h;
  assert.ok(Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) > 20);
});

test('grey and empty palettes still give colours', () => {
  const grey = lyricColors([{ r: 120, g: 120, b: 120, weight: 1 }], false);
  assert.equal(grey.ink.length, 3);
  assert.equal(lyricColors([], true).accent.length, 3);
  assert.ok(lyricColors(null, false).ink.every(Number.isFinite));
});
