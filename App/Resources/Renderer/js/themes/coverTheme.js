import * as THREE from '../../vendor/three.module.min.js';
import { PaletteBlend } from '../engine/palette.js';
import { coverField, loadCover, paletteCover } from '../engine/coverField.js';
import { loadDisplayFont } from '../engine/ink.js';
import { coverLayout, blendLayout, captionAnchor } from '../core/coverLayout.js';
import { damp } from '../core/easing.js';

const RISE_RATE = 1.6;
const TEXT_RATE = 9;
const DAY_RATE = 6;
const SLIDE_RATE = 5;

/**
 * Base for the themes built from the cover itself (Press, Signal, Relief). It follows the current
 * song's cover (at full quality, uncropped), lays the cover and a theme-specific lyric region out so
 * lyrics never sit on the picture, slides the cover up in "No lyrics" to make room for the song's name,
 * and eases between the theme's hand-built dark and light looks. Subclasses set `layoutKind` and implement
 * createLyrics(), build(), applyField(field), release(field) and draw(state); optionally onVariant().
 */
export class CoverTheme {
  /** The viewer's dark/light pick is drawn by the theme itself (the stage doesn't flip it). */
  static ownsAppearance = true;
  /** The cover is the picture, so the page's separate cover card isn't needed. */
  static showsCover = true;
  static variants = [];
  static labels = {};
  /** 'press' | 'signal' | 'relief': which layout and caption style the theme uses. */
  static layoutKind = 'press';
  /** The finishing effects stay off the picture (it must stay exact); a theme that draws the cover as art may allow them. */
  static avoidsPanel = true;
  /** Whether the shared flowing shader gradient may be laid over this theme. */
  static allowsGradient = true;

  constructor(engine) {
    this.engine = engine;
    this.stage = engine.stage;
    this.root = new THREE.Group();
    this.colors = new PaletteBlend();
    this.field = null;
    this.artKey = null;
    this.loading = 0;
    this.lineIndex = -2;
    this.textAmt = 0;
    this.rise = 0;
    this.day = 0;
    this.noneAmt = 0;
    this.light = false;
    this.captionAnchor = null;
    this.variant = this.constructor.variants[0];
    this.lyrics = this.createLyrics();
  }

  // MARK: Lifecycle

  activate() {
    this.stage.reset();
    // The cover must keep its colours: no filmic tone curve.
    this.stage.renderer.toneMapping = THREE.NoToneMapping;
    this.stage.scene.add(this.root);
    this.build();
    this.day = this.engine.light ? 1 : 0;
    this.#setField(coverField(paletteCover(this.#hexPalette())));
    loadDisplayFont().then(() => this.lyrics.invalidate());
  }

  deactivate() {
    this.loading += 1;
    this.root.removeFromParent();
    this.root.traverse((o) => {
      o.geometry?.dispose();
      [o.material].flat().forEach((m) => m?.dispose());
    });
    if (this.field) this.release(this.field);
    this.field?.texture.dispose();
    this.lyrics.dispose();
    this.dispose?.();
    this.stage.reset();
  }

  setPalette(palette, instant = false) {
    this.colors.setTarget(palette, instant);
  }

  setVariant(name) {
    if (!this.constructor.variants.includes(name) || name === this.variant) return;
    this.variant = name;
    this.lyrics.invalidate();
    this.onVariant?.();
  }

  // MARK: Cover

  #hexPalette() {
    const { lyric, highlight, secondary } = this.colors.targets;
    const hex = (c) => `#${c.getHexString()}`;
    return { lyric: hex(lyric), highlight: hex(highlight), secondary: hex(secondary) };
  }

  #setField(next, rise = false) {
    const old = this.field;
    try {
      this.applyField(next);
    } catch (error) {
      this.release(next);
      next.texture.dispose();
      throw error;
    }
    this.field = next;
    this.lyrics.invalidate();
    if (old) {
      this.release(old);
      if (old.texture !== this.heldTexture) old.texture.dispose();
    }
    if (rise && !(old && this.constructor.morphs)) this.rise = 0;
  }

  /** Follows the current song's cover; each new cover is "printed" in from nothing. */
  #followCover(trackID) {
    const url = trackID ? this.engine.artwork.get(trackID) ?? null : null;
    const key = `${trackID}|${url ? url.length : 'none'}`;
    if (key === this.artKey) return;
    this.artKey = key;
    const ticket = ++this.loading;
    if (!url) {
      this.#setField(coverField(paletteCover(this.#hexPalette())), true);
      return;
    }
    loadCover(url)
      .then((canvas) => { if (ticket === this.loading) this.#setField(coverField(canvas), true); })
      .catch(() => { if (ticket === this.loading) this.#setField(coverField(paletteCover(this.#hexPalette())), true); });
  }

  // MARK: Frame

  update(frame) {
    const { dt } = frame;
    this.colors.update(dt);
    const current = frame.decks.find((d) => d.role === 'current') ?? frame.decks[0] ?? null;
    this.#followCover(current?.trackID ?? null);

    const doc = current?.doc ?? null;
    const index = doc ? current.lineIndex : -1;
    const line = doc && index >= 0 ? doc.lines[index] : null;
    if (index !== this.lineIndex) {
      this.lineIndex = index;
      this.textAmt = 0;
    }
    this.textAmt = damp(this.textAmt, line && line.t !== '' ? 1 : 0, TEXT_RATE, dt);
    this.rise = damp(this.rise, 1, RISE_RATE, dt);
    this.day = damp(this.day, this.engine.light ? 1 : 0, DAY_RATE, dt);
    this.noneAmt = damp(this.noneAmt, frame.mode === 'none' ? 1 : 0, SLIDE_RATE, dt);
    const light = this.engine.light;
    if (light !== this.light) {
      this.light = light;
      this.lyrics.invalidate();
      this.onLook?.(light);
    }

    const res = this.stage.renderer.getDrawingBufferSize((this.size ??= new THREE.Vector2()));
    const dpr = this.stage.renderer.getPixelRatio();
    const layout = coverLayout(this.constructor.layoutKind, res.x, res.y, this.field.aspect);
    const placed = blendLayout(layout, this.noneAmt);
    this.captionAnchor = captionAnchor(placed.panel, res.x, res.y, dpr);
    this.avoid = { panel: this.constructor.avoidsPanel ? placed.panel : null, text: placed.text };
    this.lyrics.setAspect(placed.text.w / placed.text.h);
    const lines = doc?.lines ?? [];
    this.lyrics.update({
      line, index, count: lines.length, position: current?.position ?? 0, field: this.field,
      prev: index > 0 ? lines[index - 1] : null, next: index >= 0 ? lines[index + 1] ?? null : null,
    }, { light, variant: this.variant });

    this.draw({
      frame, dt, now: frame.now, pulse: frame.pulse, level: frame.level,
      rise: Math.min(1, this.rise), textAmt: this.textAmt, day: this.day, light, noneAmt: this.noneAmt,
      res, dpr, field: this.field, panel: placed.panel, text: placed.text,
    });
  }
}
