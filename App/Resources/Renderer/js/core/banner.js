import { FONT_HEIGHT, FONT_WIDTH, normalizeForBanner } from './bannerFont.js';

// Lays a lyric line out as a banner of character cells. A letter is 5×7 font pixels, each drawn as sx×sy cells
// (cells are taller than wide, so sx = 2 sy keeps the letters in proportion).

/** Sizes to try, biggest first: [cells per font pixel across, down]. */
export const BANNER_SCALES = [[4, 2], [2, 1], [1, 1]];
const MAX_SCALE_ROWS = 3;

/**
 * @param {string[]} words the line's words
 * @param {number} cols  cells available across
 * @param {number} rows  cells available down
 * @returns {{sx: number, sy: number, letters: {char: string, word: number, index: number, count: number, col: number, row: number}[]} | null}
 *   `col`/`row` is the letter's top-left cell, counted from the top-left of the strip; null if nothing fits.
 */
export function layoutBanner(words, cols, rows) {
  const texts = words.map(normalizeForBanner);
  for (const [sx, sy] of BANNER_SCALES) {
    const placed = tryScale(texts, cols, rows, sx, sy);
    if (placed) return placed;
  }
  return null;
}

function tryScale(texts, cols, rows, sx, sy) {
  const advance = (FONT_WIDTH + 1) * sx;
  const lineHeight = FONT_HEIGHT * sy;
  const gap = Math.max(1, sy);
  const fitsRows = Math.floor((rows + gap) / (lineHeight + gap));
  const maxLines = Math.min(MAX_SCALE_ROWS, fitsRows);
  if (maxLines < 1) return null;
  const maxChars = Math.floor((cols + sx) / advance);
  const lines = [];
  let line = [];
  let used = 0;
  texts.forEach((text, index) => {
    const length = [...text].length;
    if (length > maxChars) { line = null; return; }
    if (line === null) return;
    const need = (line.length ? 1 : 0) + length;
    if (line.length && used + need > maxChars) { lines.push(line); line = []; used = 0; }
    used += (line.length ? 1 : 0) + length;
    line.push(index);
  });
  if (line === null) return null;
  if (line.length) lines.push(line);
  if (lines.length > maxLines) return null;

  const total = lines.length * lineHeight + (lines.length - 1) * gap;
  const top = Math.floor((rows - total) / 2);
  const letters = [];
  lines.forEach((indices, lineNo) => {
    const chars = indices.reduce((n, i) => n + [...texts[i]].length, 0) + indices.length - 1;
    const left = Math.floor((cols - (chars * advance - sx)) / 2);
    let at = 0;
    indices.forEach((word) => {
      const glyphs = [...texts[word]];
      glyphs.forEach((char, index) => {
        letters.push({ char, word, index, count: glyphs.length, col: left + (at + index) * advance, row: top + lineNo * (lineHeight + gap) });
      });
      at += glyphs.length + 1;
    });
  });
  return { letters, sx, sy };
}
