import { test } from 'node:test';
import assert from 'node:assert/strict';

import { layoutBanner } from '../Resources/Renderer/js/core/banner.js';
import { canBanner, glyphFor, normalizeForBanner } from '../Resources/Renderer/js/core/bannerFont.js';

test('every letter, digit and common punctuation mark has a 5x7 glyph', () => {
  for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?-:;'\"()&/*") {
    const g = glyphFor(c);
    assert.ok(g, c);
    assert.equal(g.length, 7);
    assert.ok(g.every((row) => row.length === 5));
    assert.ok(g.some((row) => row.some(Boolean)), `${c} is not blank`);
  }
});

test('accents and curly punctuation are normalised; other alphabets are not drawable', () => {
  assert.equal(normalizeForBanner('Café’s'), "CAFE'S");
  assert.ok(canBanner('Café, “ok”'));
  assert.ok(!canBanner('こんにちは'));
});

test('a banner fits its cells, wraps into at most three lines and picks the biggest size that fits', () => {
  const words = "I'm just a soul whose intentions are good".split(' ');
  const wide = layoutBanner(words, 232, 27);
  assert.ok(wide);
  for (const l of wide.letters) {
    assert.ok(l.col >= 0 && l.col + 5 * wide.sx <= 232, 'inside across');
    assert.ok(l.row >= 0 && l.row + 7 * wide.sy <= 27, 'inside down');
  }
  assert.ok(new Set(wide.letters.map((l) => l.row)).size <= 3);
  const short = layoutBanner(['HI'], 232, 27);
  assert.equal(short.sx, 4);
});

test('a line that cannot fit at any size returns null', () => {
  assert.equal(layoutBanner(['SUPERCALIFRAGILISTICEXPIALIDOCIOUS'], 40, 10), null);
});
