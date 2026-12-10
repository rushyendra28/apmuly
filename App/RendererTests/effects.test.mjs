import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EFFECT_PRESETS, flagsOf, nextPreset, isPreset, avoidRects } from '../Resources/Renderer/js/core/effects.js';

test('the F key cycles all → glass only → off → all', () => {
  assert.deepEqual(EFFECT_PRESETS.map((p, i) => nextPreset(EFFECT_PRESETS[(i + EFFECT_PRESETS.length - 1) % EFFECT_PRESETS.length])), EFFECT_PRESETS);
  assert.equal(nextPreset('all'), 'glass');
  assert.equal(nextPreset('glass'), 'off');
  assert.equal(nextPreset('off'), 'all');
  assert.equal(nextPreset('nonsense'), 'all');
});

test('presets say which effects are on', () => {
  assert.deepEqual(flagsOf('all'), { gradient: true, glass: true, chrome: true });
  assert.deepEqual(flagsOf('glass'), { gradient: false, glass: true, chrome: false });
  assert.deepEqual(flagsOf('off'), { gradient: false, glass: false, chrome: false });
  assert.deepEqual(flagsOf('whatever'), flagsOf('all'));
  assert.ok(isPreset('glass') && !isPreset('x'));
});

test('flags are copies, so callers cannot change the presets', () => {
  const flags = flagsOf('all');
  flags.chrome = false;
  assert.equal(flagsOf('all').chrome, true);
});

test('avoid rectangles are zero-sized when a theme has nothing to protect', () => {
  assert.deepEqual(avoidRects(null, null), [[0, 0, 0, 0], [0, 0, 0, 0]]);
  assert.deepEqual(avoidRects({ x: 1, y: 2, w: 3, h: 4 }, null)[0], [1, 2, 3, 4]);
});
