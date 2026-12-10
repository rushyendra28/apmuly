import { TextCanvas } from './textCanvas.js';
import { wrapWords, wordWeight } from '../../core/lyricLayout.js';
import { DISPLAY_STACK } from '../ink.js';

const PAD = 0.055;
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Press: the line set as a riso poster. Left-aligned, stacked, uppercase. Sung words are filled and
 * alternate between the two inks (red channel = ink one, green = ink two); words still to come are
 * ghost outlines (blue). The first lines of the sheet carry the line number and a rule.
 */
export class PosterText extends TextCanvas {
  keyOf({ line, index, count, position }) {
    if (!line || line.t === '') return `rest|${index}`;
    return `${index}|${count}|${line.t}|${line.w.map((w) => Math.round(wordWeight(w, position) * 12)).join(',')}`;
  }

  render(ctx, W, H, { line, index, count, position }) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const pad = W * PAD;
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 ${W * 0.03}px ${MONO}`;
    ctx.fillStyle = 'rgb(255,0,0)';
    ctx.fillText(`Nº ${pad2(Math.max(0, index) + 1)} / ${pad2(count)}`, pad, pad + W * 0.03);
    ctx.fillStyle = 'rgb(0,255,0)';
    ctx.fillRect(pad, pad * 1.9 + W * 0.03, W - pad * 2, Math.max(3, W * 0.006));
    const top = pad * 2.6 + W * 0.03;
    const room = H - top - pad;

    if (!line || line.t === '') {
      ctx.font = `800 ${Math.min(room, W * 0.5)}px ${DISPLAY_STACK}`;
      ctx.strokeStyle = 'rgb(0,0,255)';
      ctx.lineWidth = Math.max(3, W * 0.006);
      ctx.textBaseline = 'middle';
      ctx.strokeText('♪', pad, top + room / 2);
      return;
    }
    const texts = line.w.map((w) => w.t.toUpperCase());
    let font = Math.max(14, Math.min(W * 0.25, room * 0.5));
    let rows;
    for (;;) {
      ctx.font = `800 ${font}px ${DISPLAY_STACK}`;
      rows = wrapWords(texts, (t) => ctx.measureText(t).width, W - pad * 2, ctx.measureText(' ').width * 0.9);
      if (rows.length * font * 0.94 <= room || font <= 36) break;
      font *= 0.93;
    }
    const lineHeight = font * 0.94;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2.5, font * 0.03);
    const y0 = top + (room - rows.length * lineHeight) / 2 + lineHeight / 2;
    rows.forEach((row, r) => row.words.forEach((word) => {
      const weight = wordWeight(line.w[word.index], position);
      const x = pad + word.x;
      const y = y0 + r * lineHeight;
      if (weight >= 0.55) {
        const v = Math.round(255 * weight);
        ctx.fillStyle = word.index % 2 === 0 ? `rgb(${v},0,0)` : `rgb(0,${v},0)`;
        ctx.fillText(texts[word.index], x, y);
      } else {
        ctx.strokeStyle = 'rgb(0,0,255)';
        ctx.strokeText(texts[word.index], x, y);
      }
    }));
  }
}
