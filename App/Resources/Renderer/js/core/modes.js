// How lyrics are presented. The song-name button cycles through these in order.

/** 'visualizer' = themed 3D lyrics, 'lyrics' = scrolling sheet, 'none' = no lyrics, just the cover. */
export const MODES = Object.freeze(['visualizer', 'lyrics', 'none']);

export const MODE_LABELS = Object.freeze({ visualizer: 'Lyric visualizer', lyrics: 'Lyrics', none: 'No lyrics' });

export const isMode = (name) => typeof name === 'string' && MODES.includes(name);

/** The mode after `mode` (wraps around); an unknown mode starts the cycle over. */
export function nextMode(mode) {
  const index = MODES.indexOf(mode);
  return MODES[(index + 1) % MODES.length];
}
