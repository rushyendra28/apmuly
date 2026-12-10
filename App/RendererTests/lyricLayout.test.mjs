import { test } from 'node:test';
import assert from 'node:assert/strict';

import { wrapWords, percentileRange, wordWeight } from '../Resources/Renderer/js/core/lyricLayout.js';

const measure = (t) => t.length * 10;

test('words wrap into rows that fit', () => {
  const rows = wrapWords(['aaaa', 'bbbb', 'cccc', 'dd'], measure, 100, 10);
  assert.deepEqual(rows.map((r) => r.words.map((w) => w.index)), [[0, 1], [2, 3]]);
  assert.deepEqual(rows[0].words.map((w) => w.x), [0, 50]);
  assert.equal(rows[0].width, 90);
  assert.ok(rows.every((r) => r.width <= 100));
});

test('a word wider than the row gets its own row instead of being dropped', () => {
  const rows = wrapWords(['a', 'extraordinarily', 'b'], measure, 60, 10);
  assert.deepEqual(rows.map((r) => r.words.map((w) => w.index)), [[0], [1], [2]]);
});

test('no words, no rows', () => {
  assert.deepEqual(wrapWords([], measure, 100, 10), []);
});

test('brightness range ignores outliers and never collapses', () => {
  const values = [...Array(98).fill(0).map((_, i) => 0.2 + i * 0.004), 0, 1];
  const { lo, hi } = percentileRange(values);
  assert.ok(lo > 0.19 && hi < 0.62, `${lo} ${hi}`);
  const flat = percentileRange(Array(50).fill(0.5));
  assert.ok(flat.hi - flat.lo >= 0.15 - 1e-6);
  assert.ok(flat.lo >= 0 && flat.hi <= 1);
  assert.deepEqual(percentileRange([]), { lo: 0, hi: 1 });
});

test('a word is carved deeper as it is sung', () => {
  const w = { s: 10, e: 12 };
  assert.equal(wordWeight(w, 9), 0.42);
  assert.ok(wordWeight(w, 11) > 0.7 && wordWeight(w, 11) < 1);
  assert.equal(wordWeight(w, 12), 1);
  assert.equal(wordWeight({ s: 5, e: 5 }, 5), 1);
});
