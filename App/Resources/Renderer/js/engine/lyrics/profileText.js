import { TextCanvas } from './textCanvas.js';
import { wrapWords, wordWeight } from '../../core/lyricLayout.js';
import { lyricColors } from '../../core/lyricColors.js';

const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
/** The height the ridge reaches when its brightest column is 1, in metres, for the labels. */
const METRES = 1480;

/**
 * Relief: a survey cross-section. A ridge profile taken from the cover runs along the bottom; each word
 * of the line is a labelled spot height on a leader line down to the ridge. The word being sung gets a
 * marker and its elevation; sung words are solid, words still to come are faint.
 */
export class ProfileText extends TextCanvas {
  keyOf({ line, index, position, field }) {
    if (!line || line.t === '') return `rest|${field?.id}`;
    return `${field?.id}|${index}|${line.t}|${line.w.map((w) => Math.round(wordWeight(w, position) * 12)).join(',')}`;
  }

  render(ctx, W, H, { line, position, field }, { light }) {
    ctx.clearRect(0, 0, W, H);
    // The cover's own colours: its main hue for the words, another of its hues for the one being sung.
    const { ink, accent } = lyricColors(field?.palette, light);
    const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const profile = field?.profile ?? new Float32Array(64).fill(0.4);
    const base = H * 0.9;
    const ridgeMax = H * 0.46;
    const at = (x) => {
      const f = Math.min(profile.length - 1, Math.max(0, (x / W) * (profile.length - 1)));
      const i = Math.floor(f);
      const v = profile[i] + (profile[Math.min(profile.length - 1, i + 1)] - profile[i]) * (f - i);
      return base - (0.18 + 0.82 * v) * ridgeMax;
    };

    // Ridge and axis.
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, at(x));
    ctx.lineTo(W, base);
    ctx.closePath();
    ctx.fillStyle = rgba(ink, 0.18);
    ctx.fill();
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) (x === 0 ? ctx.moveTo(x, at(x)) : ctx.lineTo(x, at(x)));
    ctx.strokeStyle = rgba(ink, 0.9);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = rgba(ink, 0.9);
    ctx.fillRect(0, base, W, 3);
    ctx.font = `600 ${H * 0.07}px ${MONO}`;
    ctx.textBaseline = 'top';
    for (let i = 0; i <= 8; i++) {
      const x = (i / 8) * (W - 2) + 1;
      ctx.fillRect(x, base, 2, H * 0.03);
      if (i % 2 === 0) { ctx.textAlign = i === 0 ? 'left' : i === 8 ? 'right' : 'center'; ctx.fillText(`${i * 125}`, x, base + H * 0.035); }
    }
    ctx.textAlign = 'left';
    ctx.font = `600 ${H * 0.07}px ${MONO}`;
    ctx.fillStyle = rgba(ink, 0.7);
    ctx.fillText('SECTION A–A′', 4, 2);
    if (!line || line.t === '') return;

    // Spot heights: one label per word.
    const texts = line.w.map((w) => w.t);
    let size = H * 0.19;
    let rows;
    for (; size > 13; size *= 0.92) {
      ctx.font = `italic 600 ${size}px ${SERIF}`;
      rows = wrapWords(texts, (t) => ctx.measureText(t).width, W * 0.94, ctx.measureText(' ').width * 1.1);
      if (rows.length <= 2) break;
    }
    ctx.textBaseline = 'alphabetic';
    const rowY = (r) => H * (0.3 + r * 0.19) + (rows.length === 1 ? H * 0.08 : 0);
    rows.forEach((row, r) => {
      const left = (W - row.width) / 2;
      row.words.forEach((word) => {
        const w = line.w[word.index];
        const weight = wordWeight(w, position);
        const current = weight > 0.55 && weight < 1;
        const cx = left + word.x + word.width / 2;
        const y = rowY(r);
        const color = current ? accent : ink;
        const a = weight >= 1 ? 0.95 : current ? 1 : 0.38;
        const ground = at(cx);
        ctx.strokeStyle = rgba(color, a * 0.8);
        ctx.lineWidth = current ? 3 : 1.5;
        ctx.setLineDash(weight >= 1 || current ? [] : [4, 5]);
        ctx.beginPath();
        ctx.moveTo(cx, y + size * 0.18);
        ctx.lineTo(cx, ground);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = rgba(color, a);
        ctx.beginPath();
        ctx.arc(cx, ground, current ? 8 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `${current ? 'italic 700' : 'italic 600'} ${size * (current ? 1.08 : 1)}px ${SERIF}`;
        ctx.textAlign = 'center';
        ctx.fillText(texts[word.index], cx, y);
        if (current) {
          ctx.font = `700 ${H * 0.065}px ${MONO}`;
          const metres = Math.round(((base - ground) / ridgeMax - 0.18) / 0.82 * METRES);
          ctx.fillText(`▲ ${Math.max(0, metres)} m`, cx, y + size * 0.55);
        }
        ctx.textAlign = 'left';
      });
    });
  }
}
