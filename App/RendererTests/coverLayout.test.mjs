import { test } from 'node:test';
import assert from 'node:assert/strict';

import { coverLayout, blendLayout, fit, captionAnchor, LAYOUT_KINDS } from '../Resources/Renderer/js/core/coverLayout.js';
import { columnProfile } from '../Resources/Renderer/js/core/coverAnalysis.js';

const WINDOWS = [[1280, 720], [1920, 800], [700, 900], [400, 800], [2560, 1440]];
const inside = (r, W, H) => r.x >= -0.001 && r.y >= -0.001 && r.x + r.w <= W + 0.001 && r.y + r.h <= H + 0.001;
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

test('the picture keeps its shape and sits inside its box', () => {
  const box = { x: 100, y: 50, w: 400, h: 300 };
  const wide = fit(box, 2);
  assert.ok(Math.abs(wide.w / wide.h - 2) < 1e-9);
  assert.ok(wide.x >= box.x && wide.x + wide.w <= box.x + box.w && wide.y >= box.y && wide.y + wide.h <= box.y + box.h);
  const square = fit(box, 1);
  assert.equal(square.h, 300);
  assert.equal(square.x, 150);
});

test('lyrics never land on the cover, in any window shape or cover shape', () => {
  LAYOUT_KINDS.forEach((kind) => WINDOWS.forEach(([W, H]) => [1, 1.5, 0.7].forEach((aspect) => {
    const { lyrics, none } = coverLayout(kind, W, H, aspect);
    assert.ok(inside(lyrics.panel, W, H) && inside(lyrics.text, W, H) && inside(none.panel, W, H), `${kind} ${W}x${H}`);
    assert.ok(!overlaps(lyrics.panel, lyrics.text), `${kind} ${W}x${H} ${aspect}: lyrics overlap the cover`);
    assert.ok(Math.abs(lyrics.panel.w / lyrics.panel.h - aspect) < 1e-6);
  })));
});

test('Press sets lyrics beside the print in a wide window and below it in a tall one', () => {
  const wide = coverLayout('press', 1600, 800, 1).lyrics;
  assert.ok(wide.text.x >= wide.panel.x + wide.panel.w);
  const tall = coverLayout('press', 600, 900, 1).lyrics;
  assert.ok(tall.text.y + tall.text.h <= tall.panel.y);
});

test('"No lyrics" centres the cover and leaves room beneath it for the name', () => {
  LAYOUT_KINDS.forEach((kind) => {
    const { none } = coverLayout(kind, 1280, 720, 1);
    assert.ok(Math.abs(none.panel.x + none.panel.w / 2 - 640) < 1e-6);
    assert.ok(none.panel.y >= 720 * 0.2, `${kind}: no room beneath`);
  });
});

test('blending slides the cover between the two views', () => {
  const layout = coverLayout('signal', 1280, 720, 1);
  assert.deepEqual(blendLayout(layout, 0).panel, layout.lyrics.panel);
  assert.deepEqual(blendLayout(layout, 1).panel, layout.none.panel);
  const mid = blendLayout(layout, 0.5).panel;
  assert.ok(mid.y < layout.lyrics.panel.y && mid.y > layout.none.panel.y);
  assert.deepEqual(blendLayout(layout, 3).panel, layout.none.panel);
});

test('the caption sits under the cover, in CSS pixels from the top', () => {
  const anchor = captionAnchor({ x: 200, y: 400, w: 600, h: 500 }, 1000, 1000, 2, 16);
  assert.equal(anchor.cx, 250);
  assert.equal(anchor.top, 300 + 16);
  assert.equal(anchor.width, 300);
});

test('the profile spans 0 to 1 and follows the picture', () => {
  const w = 32;
  const h = 4;
  const lum = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) lum[y * w + x] = x / (w - 1);
  const p = columnProfile(lum, w, h, 16);
  assert.equal(p.length, 16);
  assert.ok(Math.min(...p) === 0 && Math.max(...p) === 1);
  assert.ok(p[15] > p[8] && p[8] > p[1]);
  assert.ok(columnProfile(new Float32Array(w * h).fill(0.4), w, h, 8).every((v) => v === 0.5));
});
