// Pure helpers for laying lyrics onto a cover (wrapping, word emphasis, brightness range).

/**
 * Breaks words into rows no wider than `maxWidth`. `measure(text)` is the width of one word;
 * `space` is the gap between words. A word wider than the row still gets a row of its own.
 * @returns {{words: {index: number, x: number, width: number}[], width: number}[]} x is the word's left edge in its row.
 */
export function wrapWords(texts, measure, maxWidth, space) {
  const rows = [];
  let row = { words: [], width: 0 };
  texts.forEach((text, index) => {
    const width = measure(text);
    const gap = row.words.length ? space : 0;
    if (row.words.length && row.width + gap + width > maxWidth) {
      rows.push(row);
      row = { words: [], width: 0 };
    }
    const x = row.words.length ? row.width + space : 0;
    row.words.push({ index, x, width });
    row.width = x + width;
  });
  if (row.words.length) rows.push(row);
  return rows;
}

/**
 * Brightness range that holds most of an image, so a dull or harsh cover still uses the plate's
 * full thin-to-thick range. Values are 0…1; the result always has hi - lo ≥ minSpan.
 */
export function percentileRange(values, low = 0.03, high = 0.97, minSpan = 0.15) {
  if (!values.length) return { lo: 0, hi: 1 };
  const sorted = Float32Array.from(values).sort();
  let lo = sorted[Math.floor(low * (sorted.length - 1))];
  let hi = sorted[Math.ceil(high * (sorted.length - 1))];
  if (hi - lo < minSpan) {
    const mid = (lo + hi) / 2;
    lo = Math.max(0, mid - minSpan / 2);
    hi = Math.min(1, lo + minSpan);
    lo = Math.max(0, hi - minSpan);
  }
  return { lo, hi };
}

/** How strongly a word is carved: sung words fully, the word being sung ramping up, the rest faintly. */
export function wordWeight(word, position) {
  if (position >= word.e) return 1;
  if (position < word.s) return 0.42;
  const t = word.e > word.s ? (position - word.s) / (word.e - word.s) : 1;
  return 0.55 + 0.45 * Math.min(1, Math.max(0, t));
}
