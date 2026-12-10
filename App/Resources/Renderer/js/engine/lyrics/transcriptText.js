import { TextCanvas, sung } from './textCanvas.js';

const MONO = '600 {px}px ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace';
const stamp = (t) => {
  const s = Math.max(0, t);
  return `T+${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
};

/**
 * Signal: the line as a terminal transcript. The line before is dimmed above, the sung line types out
 * with a blinking cursor and a timecode, and the next line waits below.
 */
export class TranscriptText extends TextCanvas {
  keyOf({ line, index, position, prev, next }) {
    const tenth = Math.floor(position * 10);
    if (!line || line.t === '') return `rest|${Math.floor(position * 2)}|${index}`;
    const typed = line.w.reduce((n, w) => n + Math.floor(sung(w, position) * w.t.length), 0);
    return `${index}|${line.t}|${typed}|${tenth}|${Math.floor(position * 2.4) % 2}|${prev?.t}|${next?.t}`;
  }

  render(ctx, W, H, { line, position, prev, next }, { light }) {
    ctx.clearRect(0, 0, W, H);
    const ink = light ? [18, 48, 107] : [120, 255, 206];
    const rgba = (a) => `rgba(${ink[0]},${ink[1]},${ink[2]},${a})`;
    const rowH = H / 3.2;
    const fontPx = Math.min(rowH * 0.7, W * 0.04);
    const fit = (text, px) => {
      ctx.font = MONO.replace('{px}', px);
      const room = W * 0.9 - px * 2;
      const width = ctx.measureText(text).width;
      return width > room ? Math.max(11, px * (room / width)) : px;
    };
    ctx.textBaseline = 'middle';
    const row = (n, text, px, color) => {
      const size = fit(text, px);
      ctx.font = MONO.replace('{px}', size);
      ctx.fillStyle = color;
      ctx.fillText(text, W * 0.05 + px * 1.6, rowH * (n + 0.62));
      return { size, x: W * 0.05 + px * 1.6 };
    };
    const small = fontPx * 0.72;
    if (prev?.t) row(0, prev.t, small, rgba(0.32));
    ctx.font = MONO.replace('{px}', small * 0.8);
    ctx.fillStyle = rgba(0.7);
    ctx.textAlign = 'right';
    ctx.fillText(stamp(position), W * 0.95, rowH * 0.62);
    ctx.textAlign = 'left';

    if (!line || line.t === '') {
      row(1, '-- no signal --', fontPx, rgba(0.45));
    } else {
      const text = line.t;
      const size = fit(`> ${text}`, fontPx);
      ctx.font = MONO.replace('{px}', size);
      const x0 = W * 0.05 + fontPx * 0.2;
      const y = rowH * 1.62;
      ctx.fillStyle = rgba(0.55);
      ctx.fillText('>', x0, y);
      let x = x0 + ctx.measureText('> ').width;
      let cursorX = x;
      line.w.forEach((word, i) => {
        const done = sung(word, position);
        const typed = Math.floor(done * word.t.length);
        const full = ctx.measureText(word.t).width;
        const head = word.t.slice(0, typed);
        if (done > 0 && done < 1) {
          ctx.fillStyle = rgba(1);
          ctx.fillRect(x - 2, y - size * 0.62, full + 4, size * 1.2);
          ctx.fillStyle = light ? '#eef1ea' : '#021208';
          ctx.fillText(word.t, x, y);
        } else {
          ctx.fillStyle = done >= 1 ? rgba(1) : rgba(0.3);
          ctx.fillText(word.t, x, y);
        }
        if (done >= 1 || (done > 0 && done < 1)) cursorX = x + (done >= 1 ? full : ctx.measureText(head).width);
        x += full + ctx.measureText(i < line.w.length - 1 ? ' ' : '').width;
      });
      if (Math.floor(position * 2.4) % 2 === 0) {
        ctx.fillStyle = rgba(0.95);
        ctx.fillRect(cursorX + 3, y - size * 0.6, size * 0.55, size * 1.15);
      }
    }
    if (next?.t) row(2, next.t, small, rgba(0.32));
  }
}
