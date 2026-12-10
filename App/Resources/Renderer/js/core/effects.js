// Visual effects shared by every theme: a flowing shader gradient and liquid-glass controls. The viewer picks a preset (F key, or the host's Effects menu); it is remembered.

export const EFFECT_PRESETS = ['all', 'glass', 'off'];
export const EFFECT_LABELS = { all: 'Effects: gradient + glass', glass: 'Effects: glass only', off: 'Effects: off' };

const FLAGS = {
  all: { gradient: true, glass: true },
  glass: { gradient: false, glass: true },
  off: { gradient: false, glass: false },
};

export const isPreset = (name) => EFFECT_PRESETS.includes(name);

/** Which effects a preset turns on. Unknown names fall back to "all". */
export const flagsOf = (name) => ({ ...(FLAGS[name] ?? FLAGS.all) });

/** The next preset in the F-key cycle. */
export const nextPreset = (name) => EFFECT_PRESETS[(EFFECT_PRESETS.indexOf(name) + 1) % EFFECT_PRESETS.length] ?? 'all';

/**
 * Where the effects must stay out: the exact cover and the lyric region, as pixel rectangles
 * (x, y, w, h; origin lower left). Null entries are ignored.
 * @returns {number[][]} two rectangles, zeros when absent
 */
export function avoidRects(panel, text) {
  const toArray = (r) => (r ? [r.x, r.y, r.w, r.h] : [0, 0, 0, 0]);
  return [toArray(panel), toArray(text)];
}
