import { TextCanvas } from './textCanvas.js';
import { wrapWords, wordWeight } from '../../core/lyricLayout.js';
import { DISPLAY_STACK } from '../ink.js';

const PAD = 0.04;
const MAX_ROWS = 3;

/**
 * Glyph: the sung line as big letters that the character field parts around and is built from.
 * Channels: red = letters already sung, green = words still to come (ghost), blue = the word being sung.
 * The theme's shader turns these into glyph-filled letters, accent-coloured on the current word.
 */
export class GlyphText extends TextCanvas {
  keyOf({ line, position }) {
    if (!line || line.t === '') return 'rest';
    return `${line.t}|${line.w.map((w) => Math.round(wordWeight(w, position) * 12)).join(',')}`;
  }

  render(ctx, W, H, { line, position }) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (!line || line.t === '') return;
    const texts = line.w.map((w) => w.t.toUpperCase());
    const room = W * (1 - PAD * 2);
    let size = Math.min(H * 0.62, W * 0.16);
    let rows;
    for (;;) {
      ctx.font = `800 ${size}px ${DISPLAY_STACK}`;
      rows = wrapWords(texts, (t) => ctx.measureText(t).width, room, ctx.measureText(' ').width * 0.9);
      if ((rows.length <= MAX_ROWS && rows.length * size * 0.98 <= H * (1 - PAD * 2)) || size <= 20) break;
      size *= 0.92;
    }
    const lineHeight = size * 0.98;
    ctx.textBaseline = 'middle';
    const y0 = (H - rows.length * lineHeight) / 2 + lineHeight / 2;
    rows.forEach((row, r) => {
      const left = (W - row.width) / 2;
      row.words.forEach((word) => {
        const weight = wordWeight(line.w[word.index], position);
        const progress = weight >= 1 ? 1 : weight >= 0.55 ? (weight - 0.55) / 0.45 : 0;
        ctx.fillStyle = weight >= 1 ? 'rgb(255,0,0)'
          : weight >= 0.55 ? `rgb(255,0,${Math.round(80 + 175 * progress)})`
            : 'rgb(0,255,0)';
        ctx.fillText(texts[word.index], left + word.x, y0 + r * lineHeight);
      });
    });
  }
}
