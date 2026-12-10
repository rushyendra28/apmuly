import { test } from 'node:test';
import assert from 'node:assert/strict';

import { effectiveAppearance, otherAppearance, flipAmount, isAppearance } from '../Resources/Renderer/js/core/appearance.js';

test('without a pick each theme keeps its own look', () => {
  assert.equal(effectiveAppearance(null, 'kinetic'), 'dark');
  assert.equal(effectiveAppearance(undefined, 'grunge'), 'light');
  assert.equal(effectiveAppearance(null, 'press'), 'light');
  assert.equal(effectiveAppearance(null, 'signal'), 'dark');
});

test('a pick applies to every theme', () => {
  ['kinetic', 'grunge', 'paper', 'press', 'signal', 'relief'].forEach((t) => {
    assert.equal(effectiveAppearance('light', t), 'light');
    assert.equal(effectiveAppearance('dark', t), 'dark');
  });
});

test('a theme is flipped only when shown in the other look', () => {
  assert.equal(flipAmount('light', 'kinetic'), 1);
  assert.equal(flipAmount('dark', 'kinetic'), 0);
  assert.equal(flipAmount('dark', 'grunge'), 1);
  assert.equal(flipAmount('light', 'grunge'), 0);
});

test('helpers', () => {
  assert.equal(otherAppearance('dark'), 'light');
  assert.equal(otherAppearance('light'), 'dark');
  assert.ok(isAppearance('dark') && !isAppearance('sepia') && !isAppearance(null));
});
