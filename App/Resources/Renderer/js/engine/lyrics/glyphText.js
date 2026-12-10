import * as THREE from '../../../vendor/three.module.min.js';
import { TextCanvas } from './textCanvas.js';
import { wrapWords, wordWeight } from '../../core/lyricLayout.js';
import { layoutBanner } from '../../core/banner.js';
import { canBanner, glyphFor, FONT_HEIGHT, FONT_WIDTH } from '../../core/bannerFont.js';
import { DISPLAY_STACK } from '../ink.js';

const FALLBACK_STACK = `${DISPLAY_STACK}, system-ui, sans-serif`;
/** A cell is this much narrower than it is tall; the fallback text is stretched to match. */
export const CELL_ASPECT = 0.55;

/**
 * Glyph: the sung line as a banner drawn one font pixel per character cell. The canvas has one pixel per cell
 * of the strip (nearest filtering), so the shader can turn each lit pixel into a dense character.
 * Channels: red = letters already sung, green = letters still to come, blue = the word being sung.
 * Lines the 5×7 font can't draw (other alphabets) are drawn with a normal font onto the same cell grid.
 */
export class GlyphText extends TextCanvas {
  constructor() {
    super(1);
    this.cols = 1;
    this.rows = 1;
  }

  /** The text canvas follows the cell grid, not the strip's aspect. */
  setAspect() {}

  /** Cells across and down the strip; reallocates only when they change. */
  setGrid(cols, rows) {
    if (cols === this.cols && rows === this.rows && this.canvas.width === cols) return;
    this.cols = cols;
    this.rows = rows;
    this.canvas.width = cols;
    this.canvas.height = rows;
    this.texture.dispose();
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.magFilter = THREE.NearestFilter;
    this.key = null;
  }

  keyOf({ line, position }) {
    if (!line || line.t === '') return `${this.cols}x${this.rows}|rest`;
    return `${this.cols}x${this.rows}|${line.t}|${line.w.map((w) => Math.round(wordWeight(w, position) * 12)).join(',')}`;
  }

  render(ctx, W, H, { line, position }) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (!line || line.t === '') return;
    const words = line.w.map((w) => w.t);
    if (canBanner(words.join(' '))) this.#bitmapBanner(ctx, W, H, words, line, position);
    else this.#systemBanner(ctx, W, H, words, line, position);
  }

  #bitmapBanner(ctx, W, H, words, line, position) {
    const layout = layoutBanner(words, W, H);
    if (!layout) { this.#systemBanner(ctx, W, H, words, line, position); return; }
    const image = ctx.getImageData(0, 0, W, H);
    const { sx, sy, letters } = layout;
    letters.forEach((letter) => {
      const glyph = glyphFor(letter.char);
      if (!glyph) return;
      const tone = toneOf(line.w[letter.word], position, letter.index, letter.count);
      for (let gy = 0; gy < FONT_HEIGHT; gy += 1) {
        for (let gx = 0; gx < FONT_WIDTH; gx += 1) {
          if (!glyph[gy][gx]) continue;
          for (let dy = 0; dy < sy; dy += 1) {
            for (let dx = 0; dx < sx; dx += 1) {
              const x = letter.col + gx * sx + dx;
              const y = letter.row + gy * sy + dy;
              if (x < 0 || y < 0 || x >= W || y >= H) continue;
              const at = (y * W + x) * 4;
              image.data[at] = tone[0];
              image.data[at + 1] = tone[1];
              image.data[at + 2] = tone[2];
            }
          }
        }
      }
    });
    ctx.putImageData(image, 0, 0);
  }

  /** Other alphabets: ordinary text, stretched to the cells' shape, sized to fit. */
  #systemBanner(ctx, W, H, words, line, position) {
    const room = W * CELL_ASPECT * 0.94; // width in "square" units after the stretch
    let size = Math.min(H * 0.5, 14);
    let rows;
    ctx.save();
    ctx.setTransform(1 / CELL_ASPECT, 0, 0, 1, 0, 0);
    for (let tries = 0; tries < 24; tries += 1) {
      ctx.font = `700 ${size}px ${FALLBACK_STACK}`;
      rows = wrapWords(words, (t) => ctx.measureText(t).width, room, ctx.measureText(' ').width);
      if (rows.length * size * 1.15 <= H || size <= 6) break;
      size -= 1;
    }
    ctx.textBaseline = 'middle';
    const lineHeight = size * 1.15;
    const y0 = (H - rows.length * lineHeight) / 2 + lineHeight / 2;
    rows.forEach((row, r) => {
      const left = (room / 0.94 - row.width) / 2;
      row.words.forEach((word) => {
        const tone = toneOf(line.w[word.index], position, 0, 1);
        ctx.fillStyle = `rgb(${tone[0]},${tone[1]},${tone[2]})`;
        ctx.fillText(words[word.index], left + word.x, y0 + r * lineHeight);
      });
    });
    ctx.restore();
  }
}

/** [red, green, blue] for one letter: sung, still to come, or part of the word being sung. */
export function toneOf(word, position, index, count) {
  if (position >= word.e) return [255, 0, 0];
  if (position < word.s) return [0, 255, 0];
  const progress = word.e > word.s ? (position - word.s) / (word.e - word.s) : 1;
  return index < Math.floor(progress * count + 0.0001) ? [255, 0, 255] : [0, 255, 255];
}
