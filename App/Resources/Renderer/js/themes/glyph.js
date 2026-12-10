import * as THREE from '../../vendor/three.module.min.js';
import { CoverTheme } from './coverTheme.js';
import { GlyphText } from '../engine/lyrics/glyphText.js';
import { fullscreenQuad } from '../engine/fullscreen.js';
import { GLYPH_CELL_ASPECT, GLYPH_FRAGMENT, GLYPH_RAMP, GLYPH_VERTEX } from '../engine/shaders/glyph.js';
import { lyricColors } from '../core/lyricColors.js';
import { damp } from '../core/easing.js';

const VARIANT_INDEX = { portrait: 0, rain: 1, field: 2 };
const ATLAS_H = 48;
const ATLAS_W = Math.round(ATLAS_H * GLYPH_CELL_ASPECT);
const CELL_ROWS = 80;
const MIN_CELL_PX = 8;
const MOUSE_IN = 10;
const MOUSE_OUT = 1.6;

const srgb = (rgb) => new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);

/** The character grid: cell size in pixels, and the whole cells the lyric strip covers (origin counted from the lower left). */
export function cellGrid(height, dpr, strip) {
  const cellH = Math.max(MIN_CELL_PX * dpr, height / CELL_ROWS);
  const cellW = cellH * GLYPH_CELL_ASPECT;
  const x = Math.ceil(strip.x / cellW);
  const y = Math.ceil(strip.y / cellH);
  const cols = Math.max(1, Math.floor((strip.x + strip.w) / cellW) - x);
  const rows = Math.max(1, Math.floor((strip.y + strip.h) / cellH) - y);
  return { cellW, cellH, x, y, cols, rows };
}

/** A strip of the ramp's characters, white on transparent, one per cell. */
function glyphAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W * GLYPH_RAMP.length;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${ATLAS_H * 0.92}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  [...GLYPH_RAMP].forEach((char, i) => {
    if (char !== ' ') ctx.fillText(char, i * ATLAS_W + ATLAS_W / 2, ATLAS_H / 2 + ATLAS_H * 0.04);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

/**
 * Glyph — the window is a field of characters. The cover is drawn as ASCII in the cover's own colours
 * (or as falling rain that reveals it, or a flowing field), the pointer pushes and lights the cells under
 * it and a click sends a ring through them. The sung line is built from big letters filled with glyphs,
 * with the field parting around them; the word being sung takes an accent colour from the cover.
 */
export class GlyphTheme extends CoverTheme {
  static variants = ['portrait', 'rain', 'field'];
  static labels = { portrait: 'Portrait', rain: 'Rain', field: 'Field' };
  static layoutKind = 'glyph';
  static avoidsPanel = false;
  /** The strip has no plate (the field parts around the letters), so the gradient may run under it. */
  static gradientIgnoresText = true;
  /** The field is already a flowing, cover-coloured shader; a gradient over it only fogs the characters. */
  static allowsGradient = false;

  createLyrics() {
    return new GlyphText();
  }

  build() {
    this.atlas = glyphAtlas();
    this.pointerState = { x: -1e4, y: -1e4, amount: 0, target: 0, click: -1 };
    this.uniforms = {
      uCover: { value: null }, uAtlas: { value: this.atlas }, uText: { value: this.lyrics.texture },
      uRes: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(-1e4, -1e4) },
      uPanel: { value: new THREE.Vector4() }, uStripCell: { value: new THREE.Vector4() }, uCell: { value: new THREE.Vector2(8, 14) }, uBias: { value: 0 }, uClick: { value: new THREE.Vector3(0, 0, -1) },
      uInk: { value: new THREE.Color() }, uAccent: { value: new THREE.Color() },
      uPalA: { value: new THREE.Color() }, uPalB: { value: new THREE.Color() },
      uLo: { value: 0 }, uHi: { value: 1 }, uDpr: { value: 1 }, uTime: { value: 0 }, uPulse: { value: 0 }, uLevel: { value: 0 }, uDay: { value: 0 },
      uVariant: { value: 0 }, uTextAmt: { value: 0 }, uRise: { value: 0 }, uMouseAmt: { value: 0 },
    };
    this.scene = fullscreenQuad(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: GLYPH_VERTEX, fragmentShader: GLYPH_FRAGMENT }));
    this.root.add(this.scene);
  }

  applyField(field) {
    this.uniforms.uCover.value = field.texture;
    this.uniforms.uLo.value = field.lo;
    this.uniforms.uHi.value = field.hi;
    this.coverHeight = field.texture.image?.height ?? 512;
    this.paletteKey = null;
  }

  release() {}

  dispose() {
    this.atlas.dispose();
  }

  /** Pointer in CSS pixels from the top left (null when it leaves the window). `down` starts a ring. */
  pointer(x, y, down = false) {
    const p = this.pointerState;
    if (!p) return;
    if (x === null) {
      p.target = 0;
      return;
    }
    p.x = x;
    p.y = y;
    p.target = 1;
    if (down) p.click = 0;
  }

  /** Colours from the cover's own palette, adjusted to read on the current background. */
  #palette(field, light) {
    const key = `${field?.id}|${light}`;
    if (key === this.paletteKey) return;
    this.paletteKey = key;
    const { ink, accent } = lyricColors(field?.palette, light);
    const u = this.uniforms;
    u.uInk.value.copy(srgb(ink));
    u.uAccent.value.copy(srgb(accent));
    const colors = (field?.palette ?? []).slice().sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0));
    const pick = (i, fallback) => srgb(colors[i] ? [colors[i].r, colors[i].g, colors[i].b] : fallback);
    u.uPalA.value.copy(pick(1, ink));
    u.uPalB.value.copy(pick(0, accent));
  }

  draw(s) {
    const u = this.uniforms;
    const p = this.pointerState;
    this.#palette(s.field, s.light);
    p.amount = damp(p.amount, p.target, p.target > p.amount ? MOUSE_IN : MOUSE_OUT, s.dt);
    if (p.click >= 0) p.click += s.dt;
    u.uMouseAmt.value = p.amount;
    u.uMouse.value.set(p.x * s.dpr, s.res.y - p.y * s.dpr);
    u.uClick.value.set(u.uMouse.value.x, u.uMouse.value.y, p.click);
    u.uRes.value.copy(s.res);
    u.uDpr.value = s.dpr;
    u.uTime.value = s.now;
    u.uPulse.value = s.pulse;
    u.uLevel.value = s.level ?? 0;
    u.uDay.value = s.day;
    u.uRise.value = s.rise;
    u.uVariant.value = VARIANT_INDEX[this.variant] ?? 0;
    u.uTextAmt.value = s.textAmt * (1 - s.noneAmt);
    const grid = cellGrid(s.res.y, s.dpr, s.text);
    u.uCell.value.set(grid.cellW, grid.cellH);
    u.uStripCell.value.set(grid.x, grid.y, grid.cols, grid.rows);
    u.uBias.value = Math.max(0, Math.log2(Math.max(1, (grid.cellH * (this.coverHeight ?? 512)) / s.panel.h)));
    this.lyrics.setGrid(grid.cols, grid.rows);
    u.uPanel.value.set(s.panel.x, s.panel.y, s.panel.w, s.panel.h);
  }
}
