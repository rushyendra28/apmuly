import * as THREE from '../../vendor/three.module.min.js';
import { CoverTheme } from './coverTheme.js';
import { fullscreenQuad } from '../engine/fullscreen.js';
import { PosterText } from '../engine/lyrics/posterText.js';
import { PRESS_FRAGMENT, PRESS_VERTEX, SEPARATE_FRAGMENT } from '../engine/shaders/press.js';

const SEPARATION_SIDE = 512;
const PAPER_LIGHT = new THREE.Color('#f3ecda');
const PAPER_DARK = new THREE.Color('#0d0d10');
const VARIANT_INDEX = { riso: 0, dither: 1, both: 2 };

/**
 * Press — the cover as a print. It is separated into two spot inks taken from the cover's own colours
 * (plus a black or white plate), and printed as risograph dots, ordered-dither pixels, or both, with
 * the plates drifting out of register on the beat. Dark is black stock with glowing inks; light is
 * cream paper. The lyrics are a riso poster beside the print: sung words are filled in alternating inks,
 * words still to come are ghost outlines.
 */
export class PressTheme extends CoverTheme {
  static variants = ['riso', 'dither', 'both'];
  static labels = { riso: 'Risograph', dither: 'Dither', both: 'Riso + Dither' };

  static layoutKind = 'press';

  createLyrics() {
    return new PosterText(1);
  }

  build() {
    this.sepScene = new THREE.Scene();
    this.sepCamera = new THREE.Camera();
    this.sepMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uCover: { value: null }, uInk1: { value: new THREE.Color() }, uInk2: { value: new THREE.Color() },
        uPaper: { value: PAPER_LIGHT.clone() }, uDark: { value: 0 },
      },
      vertexShader: PRESS_VERTEX, fragmentShader: SEPARATE_FRAGMENT,
    });
    const quad = fullscreenQuad(this.sepMaterial);
    this.sepScene.add(quad);

    this.uniforms = {
      uSepL: { value: null }, uSepD: { value: null }, uPoster: { value: this.lyrics.texture }, uCover: { value: null },
      uPanel: { value: new THREE.Vector4() }, uText: { value: new THREE.Vector4() },
      uRes: { value: new THREE.Vector2(1, 1) }, uImgAspect: { value: 1 }, uTime: { value: 0 }, uPulse: { value: 0 },
      uTextAmt: { value: 0 }, uRise: { value: 0 }, uDark: { value: 0 }, uVariant: { value: 0 }, uDpr: { value: 1 },
      uInk1: { value: new THREE.Color() }, uInk2: { value: new THREE.Color() },
      uPaperL: { value: PAPER_LIGHT }, uPaperD: { value: PAPER_DARK },
    };
    this.scene = fullscreenQuad(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: PRESS_VERTEX, fragmentShader: PRESS_FRAGMENT }));
    this.root.add(this.scene);
  }

  /** Separates the cover into ink plates once (for both stocks); the scene then only reads them. */
  applyField(field) {
    const w = Math.min(SEPARATION_SIDE, Math.round(SEPARATION_SIDE * Math.min(1, field.aspect)));
    const h = Math.min(SEPARATION_SIDE, Math.round(SEPARATION_SIDE / Math.max(1, field.aspect)));
    const make = () => new THREE.WebGLRenderTarget(Math.max(64, w), Math.max(64, h), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const targets = [make(), make()];
    const { renderer } = this.stage;
    const previous = renderer.getRenderTarget();
    const u = this.sepMaterial.uniforms;
    u.uCover.value = field.texture;
    u.uInk1.value.copy(field.inks[0]);
    u.uInk2.value.copy(field.inks[1]);
    targets.forEach((target, i) => {
      u.uDark.value = i;
      u.uPaper.value.copy(i ? PAPER_DARK : PAPER_LIGHT);
      renderer.setRenderTarget(target);
      renderer.render(this.sepScene, this.sepCamera);
    });
    renderer.setRenderTarget(previous);
    field.sep = targets;
    this.uniforms.uSepL.value = targets[0].texture;
    this.uniforms.uSepD.value = targets[1].texture;
    this.uniforms.uCover.value = field.texture;
    this.uniforms.uImgAspect.value = field.aspect;
    this.uniforms.uInk1.value.copy(field.inks[0]);
    this.uniforms.uInk2.value.copy(field.inks[1]);
  }

  release(field) {
    field.sep?.forEach((t) => t.dispose());
    field.sep = null;
  }

  dispose() {
    this.sepMaterial.dispose();
    this.sepScene.traverse((o) => o.geometry?.dispose());
  }

  draw(s) {
    const u = this.uniforms;
    u.uRes.value.copy(s.res);
    u.uPanel.value.set(s.panel.x, s.panel.y, s.panel.w, s.panel.h);
    u.uText.value.set(s.text.x, s.text.y, s.text.w, s.text.h);
    u.uDpr.value = s.dpr;
    u.uTime.value = s.now;
    u.uPulse.value = s.pulse;
    u.uTextAmt.value = s.textAmt;
    u.uRise.value = s.rise;
    u.uDark.value = 1 - s.day;
    u.uVariant.value = VARIANT_INDEX[this.variant] ?? 0;
  }
}
