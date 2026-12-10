import * as THREE from '../../vendor/three.module.min.js';
import { ShaderPass } from '../../vendor/addons/postprocessing/ShaderPass.js';
import { EFFECTS_FRAGMENT } from './shaders/effects.js';
import { avoidRects, flagsOf, isPreset } from '../core/effects.js';
import { damp } from '../core/easing.js';

const RATE = 3;
const STORAGE_KEY = 'apmuly.effects';

const css = `
  /* Liquid glass: the controls become frosted, lit panes with a bright edge and a soft specular sheen. */
  body.glass #mode-button, body.glass #variant-button, body.glass #appearance-toggle,
  body.glass #caption.signal, body.glass #caption.relief, body.glass #caption.glyph {
    background: linear-gradient(150deg, rgba(255,255,255,0.28), rgba(255,255,255,0.06) 60%, rgba(255,255,255,0.14)) !important;
    -webkit-backdrop-filter: blur(22px) saturate(1.9) brightness(1.1); backdrop-filter: blur(22px) saturate(1.9) brightness(1.1);
    border: 1px solid rgba(255,255,255,0.38) !important;
    box-shadow: inset 0 1.5px 0 rgba(255,255,255,0.7), inset 1px 0 0 rgba(255,255,255,0.28), inset 0 -12px 20px rgba(255,255,255,0.07),
      0 12px 32px rgba(0,0,0,0.28) !important;
    color: rgba(255,255,255,0.95) !important;
    overflow: hidden;
  }
  body.glass.light #mode-button, body.glass.light #variant-button, body.glass.light #appearance-toggle,
  body.glass.light #caption.signal, body.glass.light #caption.relief, body.glass.light #caption.glyph {
    background: linear-gradient(150deg, rgba(255,255,255,0.7), rgba(255,255,255,0.28) 60%, rgba(255,255,255,0.5)) !important;
    border-color: rgba(255,255,255,0.85) !important;
    box-shadow: inset 0 1.5px 0 rgba(255,255,255,0.95), inset 0 -12px 20px rgba(255,255,255,0.3), 0 12px 30px rgba(40,30,20,0.18) !important;
    color: rgba(24,24,28,0.92) !important;
  }
  body.glass #mode-button::before, body.glass #variant-button::before, body.glass #appearance-toggle::before,
  body.glass #caption.signal::before, body.glass #caption.relief::before, body.glass #caption.glyph::before {
    content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
    background: radial-gradient(120% 90% at 25% -10%, rgba(255,255,255,0.55), rgba(255,255,255,0) 55%);
    mix-blend-mode: soft-light;
  }
  /* Chromium-based hosts (Windows) also refract what is behind the glass. */
  body.glass.refract #mode-button, body.glass.refract #variant-button, body.glass.refract #appearance-toggle {
    -webkit-backdrop-filter: url(#apmuly-refract) blur(14px) saturate(1.9) brightness(1.1);
    backdrop-filter: url(#apmuly-refract) blur(14px) saturate(1.9) brightness(1.1);
  }
`;

const REFRACT_SVG = `
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <filter id="apmuly-refract" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="2" seed="7" result="noise"/>
      <feGaussianBlur in="noise" stdDeviation="2" result="soft"/>
      <feDisplacementMap in="SourceGraphic" in2="soft" scale="26" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </svg>`;

const readPreset = () => {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isPreset(value) ? value : null;
  } catch {
    return null;
  }
};

/**
 * The finishing effects every theme shares, so they look the same across themes: a flowing shader gradient
 * (one screen-space pass) and liquid-glass controls (CSS). Each fades in and out;
 * themes mark the areas the effects must keep out of (the exact cover, the lyric strip).
 */
export class Effects {
  constructor(initial = 'all') {
    this.preset = readPreset() ?? (isPreset(initial) ? initial : 'all');
    this.gradient = 0;
    this.colors = ['#c2335e', '#f6dfe6', '#5a3440'].map((c) => new THREE.Color(c));
    this.pass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uLight: { value: 0 }, uGrad: { value: 0 },
        uC0: { value: this.colors[0] }, uC1: { value: this.colors[1] }, uC2: { value: this.colors[2] },
        uAvoidA: { value: new THREE.Vector4() }, uAvoidB: { value: new THREE.Vector4() }, uGradAvoidsB: { value: 1 },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: EFFECTS_FRAGMENT,
    });
    this.pass.enabled = false;

    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    document.body.insertAdjacentHTML('beforeend', REFRACT_SVG);
    document.body.classList.toggle('refract', Boolean(navigator.userAgentData));
    this.#applyBodyClass();
  }

  setPreset(name) {
    if (!isPreset(name)) return;
    this.preset = name;
    try { localStorage.setItem(STORAGE_KEY, name); } catch { /* not persisted */ }
    this.#applyBodyClass();
  }

  #applyBodyClass() {
    document.body.classList.toggle('glass', flagsOf(this.preset).glass);
  }

  /** @param {{allowsGradient?: boolean, gradientIgnoresText?: boolean, dt: number, now: number, light: boolean, palette: object, size: {width: number, height: number}, panel?: object|null, text?: object|null}} s */
  update(s) {
    const flags = flagsOf(this.preset);
    this.gradient = damp(this.gradient, flags.gradient && s.allowsGradient !== false ? 1 : 0, RATE, s.dt);
    this.pass.enabled = this.gradient > 0.002;
    if (!this.pass.enabled) return;
    ['highlight', 'lyric', 'secondary'].forEach((role, i) => this.colors[i].set(s.palette?.[role] ?? ['#c2335e', '#f6dfe6', '#5a3440'][i]));
    const u = this.pass.uniforms;
    const [a, b] = avoidRects(s.panel, s.text);
    u.uRes.value.set(s.size.width, s.size.height);
    u.uTime.value = s.now;
    u.uLight.value = s.light ? 1 : 0;
    u.uGrad.value = this.gradient;
    u.uGradAvoidsB.value = s.gradientIgnoresText ? 0 : 1;
    u.uAvoidA.value.set(...a);
    u.uAvoidB.value.set(...b);
  }
}
