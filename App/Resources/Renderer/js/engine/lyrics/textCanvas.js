import * as THREE from '../../../vendor/three.module.min.js';

const WIDTH = 1024;
const MIN_HEIGHT = 96;
const MAX_HEIGHT = 1536;

/**
 * A canvas texture a theme draws its lyric line onto. It matches the shape of the region it will be
 * shown in, and redraws only when what it shows changes. Subclasses implement keyOf() and render().
 */
export class TextCanvas {
  constructor(aspect = 1) {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.anisotropy = 4;
    this.key = null;
    this.aspect = 0;
    this.setAspect(aspect);
  }

  get width() { return this.canvas.width; }
  get height() { return this.canvas.height; }

  /** Matches the region's shape (width / height); reallocates only when it changes noticeably. */
  setAspect(aspect) {
    if (this.aspect && Math.abs(aspect - this.aspect) / this.aspect < 0.04) return;
    this.aspect = aspect;
    this.canvas.width = WIDTH;
    this.canvas.height = Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, WIDTH / aspect)));
    this.texture.dispose();
    this.key = null;
  }

  /** Forces a redraw on the next update (look, cover or style changed). */
  invalidate() {
    this.key = null;
  }

  /**
   * @param {{line: object|null, index: number, count: number, position: number, prev: object|null, next: object|null, field: object|null}} state
   * @param {{light: boolean, variant: string}} look
   * @returns {boolean} whether it redrew
   */
  update(state, look) {
    const key = `${this.aspect}|${look.light}|${look.variant}|${this.keyOf(state)}`;
    if (key === this.key) return false;
    this.key = key;
    this.render(this.ctx, this.canvas.width, this.canvas.height, state, look);
    this.texture.needsUpdate = true;
    return true;
  }

  dispose() {
    this.texture.dispose();
  }
}

export const sung = (word, position) => (position >= word.e ? 1 : position < word.s ? 0 : word.e > word.s ? (position - word.s) / (word.e - word.s) : 1);
