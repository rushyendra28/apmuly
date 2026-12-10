// Run: node --test 'App/RendererTests/*.test.mjs'
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MODES, MODE_LABELS, isMode, nextMode } from '../Resources/Renderer/js/core/modes.js';

test('the button cycles visualizer → lyrics → no lyrics → visualizer', () => {
  assert.equal(nextMode('visualizer'), 'lyrics');
  assert.equal(nextMode('lyrics'), 'none');
  assert.equal(nextMode('none'), 'visualizer');
});

test('an unknown mode restarts the cycle', () => {
  assert.equal(nextMode('bogus'), 'visualizer');
  assert.equal(nextMode(undefined), 'visualizer');
});

test('only the three modes are accepted and each has a label', () => {
  assert.ok(MODES.every(isMode));
  assert.ok(!isMode('Lyrics') && !isMode(null) && !isMode('__proto__'));
  assert.ok(MODES.every((m) => typeof MODE_LABELS[m] === 'string'));
});
