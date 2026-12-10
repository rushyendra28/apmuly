import * as THREE from '../../vendor/three.module.min.js';
import { gapState, retimedLine } from '../core/timeline.js';
import { layoutRows } from '../core/layout.js';
import { clamp01, smoothstep, easeInCubic, easeOutCubic, damp } from '../core/easing.js';
import { CAMERA_Z } from '../engine/stage.js';
import { PaletteBlend } from '../engine/palette.js';

/** Only show the "waiting" dots for breaks at least this long. */
const MIN_GAP_VIEW = 2.5;
const GAP_EXIT = 0.35;
const APPEAR = 0.35;
const DEFAULT_SMOOTHING = 10;

/**
 * Base for all themes. Tracks the active lyric line per track (so during an AutoMix
 * blend the outgoing song keeps its own views), creates a view when a line starts,
 * keeps retired views alive while they animate out.
 *
 * Subclasses set `static font` / `static textColor` / `static textStyle` and implement:
 * build(), updateScene(frame), createLine(deck, line, index, frame),
 * updateLine(view, deck, frame), exitLine(view, deck, frame) → still animating?
 */
export class LineTheme {
  static font = 'bold';
  static textColor = '#ffffff';
  static textStyle = {};
  /** Max emissive for words; higher lets white text on dark scenes light up fully. */
  static glowLimit = 0.55;
  /** Emissive at rest (keeps letter faces readable against dark scenes). */
  static baseGlow = 0;

  constructor(engine) {
    this.engine = engine;
    this.stage = engine.stage;
    this.factory = engine.fonts[this.constructor.font] ?? engine.fonts.bold;
    this.sparkles = engine.sparkles;
    this.root = new THREE.Group();
    this.tracks = new Map();
    this.ownedDisposables = [];
    /** The song's colours (album artwork), eased on song changes. */
    this.colors = new PaletteBlend();
  }

  // MARK: Lifecycle

  activate() {
    this.stage.reset();
    this.stage.scene.add(this.root);
    this.build();
  }

  deactivate() {
    this.tracks.forEach((track) => [track.view, ...track.retired].forEach((v) => v && this.disposeView(v)));
    this.tracks.clear();
    this.root.removeFromParent();
    this.root.traverse((object) => {
      object.geometry?.dispose();
      [object.material].flat().forEach((m) => m?.dispose());
    });
    this.ownedDisposables.forEach((d) => d.dispose());
    this.stage.reset();
  }

  setPalette(palette, instant = false) {
    this.colors.setTarget(palette, instant);
  }

  build() {}
  updateScene() {}

  // MARK: Frame

  update(frame) {
    this.colors.update(frame.dt);
    this.updateScene(frame);
    const seen = new Set(frame.decks.map((d) => d.trackID));

    frame.decks.forEach((deck) => {
      const track = this.tracks.get(deck.trackID) ?? { index: null, view: null, retired: [], deck };
      this.tracks.set(deck.trackID, track);
      track.deck = deck;
      const index = deck.doc ? deck.lineIndex : null;
      if (index !== track.index) {
        this.#retire(track, frame);
        track.view = index === null ? null : this.#createView(deck, index, frame);
        track.index = index;
      }
      if (track.view) {
        this.#adoptRetiming(track.view, deck);
        this.#placeHolder(track.view, deck);
        if (track.view.kind === 'gap') {
          this.updateGap(track.view, deck, frame);
        } else {
          this.updateLine(track.view, deck, frame);
        }
      }
      this.#updateRetired(track, deck, frame);
    });

    this.tracks.forEach((track, id) => {
      if (seen.has(id)) return;
      this.#retire(track, frame);
      const gone = { ...track.deck, opacity: Math.max(0, track.deck.opacity - frame.dt * 3) };
      track.deck = gone;
      this.#updateRetired(track, gone, frame);
      if (track.retired.length === 0) this.tracks.delete(id);
    });
  }

  #createView(deck, index, frame) {
    const lines = deck.doc.lines;
    const gap = gapState(lines, index, deck.position);
    if (gap.inGap) return gap.untilNext >= MIN_GAP_VIEW ? this.createGap(deck, index, frame) : null;
    return this.createLine(deck, lines[index], index, frame);
  }

  #retire(track, frame) {
    if (!track.view) return;
    track.view.exitStart = frame.now;
    track.view.items?.forEach((item) => {
      item.exitFrom = item.object.position.clone();
      item.exitScale = item.object.scale.clone();
    });
    this.onExitStart(track.view, frame);
    track.retired.push(track.view);
    track.view = null;
  }

  #updateRetired(track, deck, frame) {
    track.retired = track.retired.filter((view) => {
      const alive = view.kind === 'gap' ? this.exitGap(view, deck, frame) : this.exitLine(view, deck, frame);
      if (!alive) this.disposeView(view);
      return alive;
    });
  }

  /** Switches a line on screen to updated word timings (learned singer pace) without restarting it. */
  #adoptRetiming(view, deck) {
    if (view.kind !== 'line') return;
    const latest = retimedLine(view.line, deck.doc, view.index);
    if (!latest) return;
    view.line = latest;
    view.items.forEach((item) => { item.word = latest.w[item.i] ?? item.word; });
  }

  /** Outgoing songs drift up and back as they fade. */
  #placeHolder(view, deck) {
    const fade = deck.role === 'outgoing' ? 1 - deck.opacity : 0;
    view.holder.position.set(0, fade * 2.4, -fade * 6);
  }

  onExitStart() {}

  // MARK: View helpers

  newView(kind, line, index, frame) {
    const holder = new THREE.Group();
    const group = new THREE.Group();
    holder.add(group);
    this.root.add(holder);
    return { kind, line, index, holder, group, items: [], extras: [], born: frame.now, exitStart: null };
  }

  disposeView(view) {
    view.items.forEach((item) => item.mesh?.dispose());
    view.extras.forEach((object) => {
      object.removeFromParent();
      object.traverse?.((o) => {
        o.geometry?.dispose();
        [o.material].flat().forEach((m) => m?.dispose());
      });
    });
    view.holder.removeFromParent();
  }

  /** Width of a word at font size 1. */
  measure(text) {
    return this.factory.canExtrude(text) ? this.factory.geometry(text).width : this.factory.texture(text).width * 0.85;
  }

  /**
   * Lays a line's words out in centred rows at depth `z`.
   * @returns {{text: string, word: object, home: THREE.Vector3, size: number}[]}
   */
  layout(line, { fontSize = 1.2, z = 0, gap = 0.45, rowGap = 1.6, widthFactor = 0.78 } = {}) {
    const texts = line.w.map((w) => this.factory.display(w.t));
    const maxWidth = this.stage.viewSize(CAMERA_Z - z).width * widthFactor;
    const rows = layoutRows(texts.map((t) => this.measure(t) * fontSize), maxWidth, gap * fontSize);
    const size = fontSize * rows.scale;
    const top = ((rows.rowCount - 1) * rowGap * size) / 2;
    return texts.map((text, i) => ({
      text,
      word: line.w[i],
      size,
      home: new THREE.Vector3(rows.items[i].x, top - rows.items[i].row * rowGap * size, z),
    }));
  }

  /** Creates a WordMesh per laid-out word in the theme's text colour and material. */
  addWords(view, laid) {
    const { textColor, textStyle, glowLimit, baseGlow } = this.constructor;
    view.items = laid.map((entry, i) => {
      const mesh = this.factory.make(entry.text, textColor, textStyle, glowLimit, baseGlow);
      mesh.object.scale.setScalar(entry.size);
      mesh.object.position.copy(entry.home);
      view.group.add(mesh.object);
      return { ...entry, mesh, object: mesh.object, color: textColor, width: this.measure(entry.text) * entry.size, i, fired: false };
    });
    return view.items;
  }

  /**
   * Eases a per-item visual value toward `target` (frame-rate independent) so glow,
   * opacity and scale never change in a single frame. Starts at the target the first time.
   */
  smooth(item, key, target, dt, rate = DEFAULT_SMOOTHING) {
    const value = item[key] === undefined ? target : damp(item[key], target, rate, dt);
    item[key] = value;
    return value;
  }

  /** 0→1 fade-in over the first moments of a view's life. */
  appear(view, now) {
    return easeOutCubic(clamp01((now - view.born) / APPEAR));
  }

  /** World position of an object (for sparkle bursts). */
  worldOf(object) {
    return object.getWorldPosition(new THREE.Vector3());
  }

  /** One-shot sparkle burst the first time a word starts being sung (not when seeking past it). */
  popOnce(item, phase, { count = 14, speed = 4.5, kick = 0.35 } = {}) {
    if (item.fired) return;
    if (phase.state === 'ahead') return;
    item.fired = true;
    if (phase.since > 0.3) return;
    this.sparkles.burst(this.worldOf(item.object), '#ffffff', count, speed);
    this.engine.kick(kick);
  }

  // MARK: Default instrumental-break view: three dots that fill up until the next line.

  createGap(deck, index, frame) {
    const view = this.newView('gap', deck.doc.lines[index] ?? null, index, frame);
    const geometry = new THREE.SphereGeometry(0.3, 32, 20);
    view.dots = [0, 1, 2].map((i) => {
      const material = new THREE.MeshPhysicalMaterial({
        color: this.constructor.textColor, emissive: this.constructor.textColor, emissiveIntensity: 0,
        roughness: 0.2, clearcoat: 1, transparent: true, ...this.constructor.textStyle,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.x = (i - 1) * 1.1;
      view.group.add(mesh);
      return mesh;
    });
    view.extras.push(view.group);
    return view;
  }

  updateGap(view, deck, frame) {
    const gap = gapState(deck.doc.lines, deck.lineIndex, deck.position);
    const appear = clamp01((frame.now - view.born) / 0.4);
    const anticipation = gap.untilNext < 0.6 ? clamp01(gap.untilNext / 0.6) : 1;
    view.dots.forEach((dot, i) => {
      const lit = smoothstep(i / 3, (i + 1) / 3, gap.progress);
      dot.position.y = Math.abs(Math.sin(frame.now * 4 + i * 0.7)) * 0.3 * (0.4 + lit);
      dot.scale.setScalar((0.6 + 0.5 * lit + frame.pulse * 0.1) * appear * anticipation);
      dot.material.color.copy(this.colors.lyric);
      dot.material.emissive.copy(this.colors.highlight);
      dot.material.emissiveIntensity = lit * 0.4;
      dot.material.opacity = (0.3 + 0.7 * lit) * deck.opacity;
    });
  }

  exitGap(view, deck, frame) {
    const k = clamp01((frame.now - view.exitStart) / GAP_EXIT);
    view.dots.forEach((dot) => {
      dot.scale.multiplyScalar(1 - easeInCubic(k) * 0.5);
      dot.material.opacity *= 1 - k;
    });
    return k < 1;
  }
}
