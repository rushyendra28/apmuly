import * as THREE from '../../vendor/three.module.min.js';
import { CoverTheme } from './coverTheme.js';
import { TranscriptText } from '../engine/lyrics/transcriptText.js';
import { BoxesCanvas } from '../engine/lyrics/boxesCanvas.js';
import { fullscreenQuad } from '../engine/fullscreen.js';
import { SIGNAL_FRAGMENT, SIGNAL_VERTEX } from '../engine/shaders/signal.js';

/** variant → how much infrared recolouring, CRT distortion and detector overlay. */
const LOOKS = { both: { ir: 0.8, crt: 1, cv: 1 }, crt: { ir: 0, crt: 1, cv: 0 }, ir: { ir: 0.8, crt: 0, cv: 1 } };

/**
 * Signal — the cover on a curved CRT, seen in infrared with a computer-vision layer: detector boxes
 * (found by edge analysis of the real picture), tracking brackets, and the sung line as a label that
 * locks on word by word. Beats tear the picture. Dark is a phosphor monitor, light a daylight panel.
 */
export class SignalTheme extends CoverTheme {
  static variants = ['both', 'crt', 'ir'];
  static labels = { both: 'CRT + Infrared', crt: 'CRT', ir: 'Infrared' };

  static layoutKind = 'signal';
  /** The CRT/infrared look is its own colour treatment; no shader gradient over it. */
  static allowsGradient = false;

  createLyrics() {
    return new TranscriptText();
  }

  build() {
    this.boxes = new BoxesCanvas();
    this.uniforms = {
      uCover: { value: null }, uOverlay: { value: this.boxes.texture }, uTranscript: { value: this.lyrics.texture },
      uPanel: { value: new THREE.Vector4() }, uStrip: { value: new THREE.Vector4() }, uTextAmt: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
      uImgAspect: { value: 1 }, uTime: { value: 0 }, uPulse: { value: 0 }, uDay: { value: 0 }, uIr: { value: 0.9 },
      uCrt: { value: 1 }, uRise: { value: 0 }, uCv: { value: 1 }, uDpr: { value: 1 }, uAccent: { value: new THREE.Color() },
    };
    this.look = { ...LOOKS.both };
    this.scene = fullscreenQuad(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SIGNAL_VERTEX, fragmentShader: SIGNAL_FRAGMENT }));
    this.root.add(this.scene);
  }

  applyField(field) {
    this.uniforms.uCover.value = field.texture;
    this.uniforms.uImgAspect.value = field.aspect;
    this.boxes.setAspect(field.aspect);
    this.boxes.invalidate();
  }

  release() {}

  dispose() {
    this.boxes.dispose();
  }

  onVariant() {
    this.boxes.invalidate();
  }

  onLook() {
    this.boxes.invalidate();
  }

  draw(s) {
    const u = this.uniforms;
    const look = LOOKS[this.variant] ?? LOOKS.both;
    ['ir', 'crt', 'cv'].forEach((key) => {
      const name = `u${key[0].toUpperCase()}${key.slice(1)}`;
      u[name].value += (look[key] - u[name].value) * Math.min(1, s.dt * 8);
    });
    u.uRes.value.copy(s.res);
    u.uDpr.value = s.dpr;
    u.uTime.value = s.now;
    u.uPulse.value = s.pulse;
    u.uDay.value = s.day;
    u.uRise.value = s.rise;
    u.uPanel.value.set(s.panel.x, s.panel.y, s.panel.w, s.panel.h);
    u.uStrip.value.set(s.text.x, s.text.y, s.text.w, s.text.h);
    u.uTextAmt.value = s.textAmt;
    this.boxes.update({ field: s.field }, { light: s.light, variant: this.variant });
  }
}
