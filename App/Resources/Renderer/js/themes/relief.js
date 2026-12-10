import * as THREE from '../../vendor/three.module.min.js';
import { CoverTheme } from './coverTheme.js';
import { ProfileText } from '../engine/lyrics/profileText.js';
import { fullscreenQuad } from '../engine/fullscreen.js';
import { damp } from '../core/easing.js';
import { CAMERA_Z } from '../engine/stage.js';
import { BACKDROP_FRAGMENT, BACKDROP_VERTEX, RELIEF_FRAGMENT, RELIEF_VERTEX, STRIP_FRAGMENT, STRIP_VERTEX } from '../engine/shaders/relief.js';

const SEGMENTS = 240;
const FILL = 0.88;
const MORPH_SECONDS = 2.6;
const DEPTH = 0.16;
const BUMP = 12;
const VARIANT_INDEX = { topo: 0, wire: 1, both: 2 };

/**
 * Relief — the cover's brightness becomes terrain. A plate of that terrain carries the exact cover and
 * either topographic contour lines, a wireframe mesh, or both, swaying in 3D under a drifting light;
 * the window behind it continues the contours of the same cover. The sung line rises out of the
 * terrain. Dark is a survey blueprint, light a paper map.
 */
export class ReliefTheme extends CoverTheme {
  static variants = ['topo', 'wire', 'both'];
  static labels = { topo: 'Topographic', wire: 'Wireframe', both: 'Topo + Wire' };

  static layoutKind = 'relief';
  /** A new cover morphs in (voxel transition) instead of being printed from nothing. */
  static morphs = true;

  createLyrics() {
    return new ProfileText();
  }

  build() {
    const shared = {
      uCover: { value: null }, uLo: { value: 0 }, uHi: { value: 1 },
      uTime: { value: 0 }, uPulse: { value: 0 }, uDay: { value: 0 }, uImgAspect: { value: 1 }, uAccent: { value: new THREE.Color() },
    };
    this.shared = shared;
    this.plateUniforms = {
      ...shared, uDepth: { value: DEPTH }, uRise: { value: 0 }, uBump: { value: BUMP },
      uVariant: { value: 0 }, uPrev: { value: null }, uMorph: { value: 1 }, uCells: { value: new THREE.Vector2(26, 26) }, uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) }, uRot: { value: new THREE.Matrix3() },
      uLightPos: { value: new THREE.Vector3() }, uCamPos: { value: this.stage.camera.position },
    };
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, SEGMENTS, SEGMENTS),
      new THREE.ShaderMaterial({ uniforms: this.plateUniforms, vertexShader: RELIEF_VERTEX, fragmentShader: RELIEF_FRAGMENT, transparent: true, extensions: { derivatives: true } }));
    this.backdropUniforms = { ...shared, uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 } };
    this.backdrop = fullscreenQuad(new THREE.ShaderMaterial({ uniforms: this.backdropUniforms, vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT }));

    this.stripUniforms = {
      uProfile: { value: this.lyrics.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uText: { value: new THREE.Vector4() },
      uTextAmt: { value: 0 }, uDay: { value: 0 }, uDpr: { value: 1 },
    };
    this.strip = fullscreenQuad(new THREE.ShaderMaterial({ uniforms: this.stripUniforms, vertexShader: STRIP_VERTEX, fragmentShader: STRIP_FRAGMENT, transparent: true }));
    this.strip.renderOrder = 10;

    // A soft shadow under the plate (light) or glow around it (dark).
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    this.softTexture = new THREE.CanvasTexture(canvas);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.softTexture, color: '#2a1d10', transparent: true, depthWrite: false, opacity: 0 }));
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.softTexture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    this.shadow.position.z = -0.4;
    this.glow.position.z = -0.8;
    this.frame = new THREE.Group();
    this.frame.add(this.plate);
    this.root.add(this.backdrop, this.glow, this.shadow, this.frame, this.strip);
  }

  applyField(field) {
    // Keep the outgoing cover for the voxel transition (the base class must not dispose it yet).
    const old = this.field;
    if (old) {
      if (this.heldTexture && this.heldTexture !== old.texture) this.heldTexture.dispose();
      this.heldTexture = old.texture;
      this.plateUniforms.uPrev.value = old.texture;
      this.morph = 0;
    }
    const cols = Math.round(26 * Math.max(field.aspect, 1));
    const rows = Math.round(26 / Math.min(field.aspect, 1));
    this.plateUniforms.uCells.value.set(cols, rows);
    this.shared.uCover.value = field.texture;
    this.shared.uLo.value = field.lo;
    this.shared.uHi.value = field.hi;
    this.shared.uImgAspect.value = field.aspect;
    const t = this.plateUniforms.uTexel.value;
    t.set(1 / Math.min(field.texture.image.width, 512), 1 / Math.min(field.texture.image.height, 512));
  }

  release() {}

  dispose() {
    this.heldTexture?.dispose();
    this.strip.material.dispose();
    this.softTexture.dispose();
  }

  draw(s) {
    const { field } = s;
    const u = this.plateUniforms;
    this.rise = this.rise ?? 0;
    this.shared.uTime.value = s.now;
    this.shared.uPulse.value = s.pulse;
    this.shared.uDay.value = s.day;
    this.shared.uAccent.value.copy(this.colors.highlight);
    this.backdropUniforms.uRes.value.copy(s.res);
    this.backdropUniforms.uDpr.value = s.dpr;
    u.uRise.value = s.rise;
    u.uVariant.value = VARIANT_INDEX[this.variant] ?? 0;
    this.morph = Math.min(1, (this.morph ?? 1) + s.dt / MORPH_SECONDS);
    u.uMorph.value = this.morph;
    if (this.morph >= 1 && this.heldTexture) {
      this.heldTexture.dispose();
      this.heldTexture = null;
      u.uPrev.value = null;
    }

    const su = this.stripUniforms;
    su.uRes.value.copy(s.res);
    su.uText.value.set(s.text.x, s.text.y, s.text.w, s.text.h);
    su.uTextAmt.value = s.textAmt;
    su.uDay.value = s.day;
    su.uDpr.value = s.dpr;

    // The plate sits exactly in the cover's rectangle; pixels map to world units at the camera plane.
    const view = this.stage.viewSize(CAMERA_Z);
    const k = view.height / s.res.y;
    const w = s.panel.w * k * FILL;
    const h = s.panel.h * k * FILL;
    const side = Math.min(w, h);
    this.frame.position.set((s.panel.x + s.panel.w / 2 - s.res.x / 2) * k, (s.panel.y + s.panel.h / 2 - s.res.y / 2) * k, 0);
    this.frame.scale.set(w, h, Math.min(w, h));
    this.frame.rotation.set(-0.5 + Math.sin(s.now * 0.27) * 0.05 + (1 - s.rise) * -0.3, Math.sin(s.now * 0.33) * 0.16, Math.sin(s.now * 0.19) * 0.012);
    this.frame.rotation.x = Math.sin(s.now * 0.27) * 0.06 - 0.32 * (1 - this.#settle(s.dt, s.rise));
    this.frame.position.z = s.pulse * 0.2 * side;
    u.uRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(this.frame.rotation));
    const a = s.now * 0.45;
    u.uLightPos.value.set(Math.cos(a) * side, Math.sin(a * 0.7) * side * 0.6, side * 0.9);

    const soft = Math.max(w, h);
    this.shadow.scale.set(soft * 1.5, soft * 1.5, 1);
    this.shadow.position.set(this.frame.position.x, this.frame.position.y - soft * 0.03, -0.5);
    this.shadow.material.opacity = 0.4 * s.day;
    this.glow.position.set(this.frame.position.x, this.frame.position.y, -0.8);
    this.glow.scale.set(soft * 1.5, soft * 1.5, 1);
    this.glow.material.color.copy(this.colors.highlight);
    this.glow.material.opacity = (0.16 + 0.2 * s.pulse) * (1 - s.day);
  }

  #settle(dt, rise) {
    this.settled = damp(this.settled ?? 0, rise, 3, dt);
    return this.settled;
  }
}
