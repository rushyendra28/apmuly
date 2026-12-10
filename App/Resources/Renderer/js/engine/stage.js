import * as THREE from '../../vendor/three.module.min.js';
import { EffectComposer } from '../../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/addons/postprocessing/RenderPass.js';
import { OutputPass } from '../../vendor/addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../../vendor/addons/postprocessing/ShaderPass.js';
import { SongTransition } from './songTransition.js';
import { Effects } from './effects.js';

export const CAMERA_Z = 16;

/**
 * Renderer, camera and resize handling shared by all themes.
 * No bloom: text stays crisp; emphasis comes from colour, brightness and motion.
 */
export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
    this.camera.position.set(0, 0, CAMERA_Z);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new OutputPass());
    // Last, in display colours: turns a dark scene light (or the reverse) by inverting lightness and keeping hue.
    this.flipPass = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uFlip: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uFlip;
        varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float inverted = 0.07 + 0.87 * (1.0 - l);
          vec3 f = clamp(c - l + inverted, 0.0, 1.0);
          gl_FragColor = vec4(mix(c, f, uFlip), 1.0);
        }`,
    });
    this.composer.addPass(this.flipPass);
    this.effects = new Effects();
    this.composer.addPass(this.effects.pass);
    this.transition = new SongTransition();
    this.composer.addPass(this.transition.pass);

    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.matchMedia?.('(resolution: 2dppx)').addEventListener?.('change', () => this.resize());
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    // Re-read the pixel density: the window may have moved to a display with a different one.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /** World-space size of the view at `distance` in front of the camera. */
  viewSize(distance = CAMERA_Z) {
    const height = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * distance;
    return { width: height * this.camera.aspect, height };
  }

  /** Resets per-theme global state (fog, background, camera, exposure). */
  reset() {
    this.scene.fog = null;
    this.scene.background = null;
    this.scene.environment = null;
    this.camera.position.set(0, 0, CAMERA_Z);
    this.camera.rotation.set(0, 0, 0);
    this.camera.fov = 45;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 0, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
  }

  /** 0 = as the theme draws itself, 1 = lightness inverted. The pass is skipped entirely at 0. */
  setFlip(amount) {
    this.flipPass.uniforms.uFlip.value = amount;
    this.flipPass.enabled = amount > 0.001;
  }

  /** Starts the song-change mosaic, tinted with the new song's colour. */
  startTransition(tint, light) {
    this.transition.start(tint, light);
  }

  render(dt = 0) {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.transition.update(dt, { width: size.x, height: size.y });
    this.composer.render();
  }
}
