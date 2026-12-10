import * as THREE from '../../vendor/three.module.min.js';
import { percentileRange } from '../core/lyricLayout.js';
import { luminances, kmeansPalette, pickInks, sobel, findRegions, columnProfile } from '../core/coverAnalysis.js';

/** The picture is kept at up to this many pixels on its longest side, never cropped or recoloured. */
const MAX_SIDE = 1024;
/** Analysis runs on a small copy. */
const ANALYSIS_SIDE = 96;

function drawScaled(image, side) {
  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  const scale = Math.min(1, side / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Decodes a data: URL at full quality (no crop). Rejects if it isn't a readable image. */
export function loadCover(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(drawScaled(image, MAX_SIDE));
    image.onerror = () => reject(new Error('cover art could not be decoded'));
    image.src = url;
  });
}

/** Stand-in for a song whose cover hasn't arrived: its colours as a soft gradient. */
export function paletteCover(palette) {
  const side = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = palette.secondary;
  ctx.fillRect(0, 0, side, side);
  const glow = ctx.createRadialGradient(side * 0.35, side * 0.35, 0, side * 0.5, side * 0.5, side * 0.75);
  glow.addColorStop(0, palette.lyric);
  glow.addColorStop(0.5, palette.highlight);
  glow.addColorStop(1, palette.secondary);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, side, side);
  return canvas;
}

let nextId = 1;
const linear = ({ r, g, b }) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);

/**
 * Everything the themes need from one cover: its exact picture as a texture, and what's in it.
 * @returns {{texture: THREE.Texture, aspect: number, lo: number, hi: number, inks: THREE.Color[], palette: object[], regions: object[]}}
 */
export function coverField(canvas) {
  const small = drawScaled(canvas, ANALYSIS_SIDE);
  const { width: w, height: h } = small;
  const { data } = small.getContext('2d').getImageData(0, 0, w, h);
  const lum = luminances(data);
  const palette = kmeansPalette(data, 5);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  return {
    id: nextId++,
    texture,
    profile: columnProfile(lum, w, h),
    aspect: canvas.width / canvas.height,
    ...percentileRange(Array.from(lum)),
    palette,
    inks: pickInks(palette).map(linear),
    regions: findRegions(sobel(lum, w, h), w, h),
  };
}
