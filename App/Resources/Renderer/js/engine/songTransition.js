import * as THREE from '../../vendor/three.module.min.js';
import { ShaderPass } from '../../vendor/addons/postprocessing/ShaderPass.js';

const SECONDS = 1.7;

/**
 * The song-change transition shared by every theme: the new scene appears as a mosaic of tinted blocks
 * (in the new song's colour) that resolve into the real picture in a wave from the centre. Needs no copy
 * of the previous frame, and the pass is skipped entirely when idle.
 */
export class SongTransition {
  constructor() {
    this.progress = 1;
    this.pass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null }, uProgress: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
        uTint: { value: new THREE.Color('#ffffff') }, uLight: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uProgress, uLight;
        uniform vec2 uRes;
        uniform vec3 uTint;
        varying vec2 vUv;
        float hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float cellPx = max(28.0, uRes.y / 22.0);
          vec2 cells = uRes / cellPx;
          vec2 cell = floor(vUv * cells);
          vec2 center = (cell + 0.5) / cells;
          float d = length((center - 0.5) * vec2(uRes.x / uRes.y, 1.0)) * 0.85 + hash(cell) * 0.2;
          float p = clamp((uProgress * 1.6 - d) / 0.55, 0.0, 1.0);
          float detail = smoothstep(0.5, 1.0, p);
          vec3 sharp = texture2D(tDiffuse, vUv).rgb;
          vec3 block = texture2D(tDiffuse, center).rgb;
          vec3 scene = mix(block, sharp, detail);
          vec3 cover = mix(uTint * 0.22, uTint * 0.85 + 0.1, uLight);
          cover = mix(cover, block, 0.25);
          vec3 col = mix(cover, scene, smoothstep(0.0, 0.5, p));
          vec2 e = abs(fract(vUv * cells) - 0.5) * 2.0;
          float seam = smoothstep(0.8, 0.97, max(e.x, e.y));
          col *= 1.0 - seam * (1.0 - detail) * 0.55;
          col += uTint * sin(p * 3.14159) * 0.18 * (1.0 - uLight);
          gl_FragColor = vec4(mix(sharp, col, step(uProgress, 0.9999)), 1.0);
        }`,
    });
    this.pass.enabled = false;
  }

  start(tint, light) {
    this.progress = 0;
    this.pass.uniforms.uTint.value.set(tint);
    this.pass.uniforms.uLight.value = light ? 1 : 0;
    this.pass.enabled = true;
  }

  update(dt, size) {
    if (!this.pass.enabled) return;
    this.progress = Math.min(1, this.progress + dt / SECONDS);
    this.pass.uniforms.uProgress.value = this.progress;
    this.pass.uniforms.uRes.value.set(size.width, size.height);
    if (this.progress >= 1) this.pass.enabled = false;
  }
}
