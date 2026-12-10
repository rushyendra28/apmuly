import { TextCanvas } from './textCanvas.js';

const MONO = '600 22px ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/** Signal's detector layer: boxes and labels over the regions found in the real cover (drawn in the cover's own space). */
export class BoxesCanvas extends TextCanvas {
  keyOf({ field }) {
    return `${field?.id}`;
  }

  render(ctx, W, H, { field }, { light, variant }) {
    ctx.clearRect(0, 0, W, H);
    if (!field || variant === 'crt') return;
    const ink = light ? '#12306b' : '#5dffc4';
    const alt = light ? '#b0243a' : '#ffd24a';
    ctx.lineWidth = 3;
    ctx.font = MONO;
    field.regions.forEach((r, i) => {
      const [x, y, w, h] = [r.x * W, r.y * H, r.w * W, r.h * H];
      const color = i === 0 ? alt : ink;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      const c = Math.min(w, h) * 0.25;
      [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(cx + sx * c, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * c);
        ctx.stroke();
      });
      ctx.fillText(`R${String(i + 1).padStart(2, '0')}  ${(0.62 + 0.36 * r.score).toFixed(2)}`, x + 4, Math.max(26, y - 8));
      ctx.fillRect(x + w / 2 - 7, y + h / 2 - 1, 14, 2);
      ctx.fillRect(x + w / 2 - 1, y + h / 2 - 7, 2, 14);
    });
  }
}
