import * as THREE from '../vendor/three.module.min.js';
import { FontLoader } from '../vendor/addons/loaders/FontLoader.js';
import { Stage } from './engine/stage.js';
import { WordFactory } from './engine/words.js';
import { Sparkles } from './engine/particles.js';
import { Decks } from './engine/decks.js';
import { initialBeat, detectBeat, decayPulse } from './core/beat.js';
import { damp } from './core/easing.js';
import { readPalette, PaletteStore, FALLBACK_PALETTE } from './core/palette.js';
import { OnsetDetector } from './core/onsets.js';
import { WordPacer } from './core/pacer.js';
import { KineticDepth } from './themes/kinetic.js';
import { GrungeTheme } from './themes/grunge.js';
import { PaperBrushTheme } from './themes/paper.js';
import { PressTheme } from './themes/press.js';
import { SignalTheme } from './themes/signal.js';
import { ReliefTheme } from './themes/relief.js';
import { GlyphTheme } from './themes/glyph.js';
import { EFFECT_LABELS, isPreset, nextPreset } from './core/effects.js';
import { isMode } from './core/modes.js';
import { isAppearance, effectiveAppearance, otherAppearance, flipAmount } from './core/appearance.js';
import { ModeButton } from './modeButton.js';
import { AppearanceToggle } from './appearanceToggle.js';
import { VariantButton } from './variantButton.js';
import { CoverCard } from './coverCard.js';
import { CaptionCard } from './captionCard.js';
import { startDemo } from './demo.js';
import { LyricsSheet } from './sheet.js';

const FONTS = {
  bold: 'fonts/inter_extrabold.typeface.json',
};
const MAX_DT = 0.1;
/** How fast the visible pulse rises toward a beat (1/s): ~50 ms attack instead of a one-frame jump. */
const PULSE_ATTACK = 30;
/** Spectrum smoothing: bands rise fast and fall gently, like a VU meter. */
const BAND_ATTACK = 30;
const BAND_RELEASE = 6;
const MAX_TRACKED = 8;
const THEMES = { kinetic: KineticDepth, grunge: GrungeTheme, paper: PaperBrushTheme, press: PressTheme, signal: SignalTheme, relief: ReliefTheme, glyph: GlyphTheme };
const DEFAULT_THEME = 'kinetic';
const isTheme = (name) => typeof name === 'string' && Object.prototype.hasOwnProperty.call(THEMES, name);

/**
 * Messages to the host app: WKWebView on macOS, WebView2 on Windows. Status is also mirrored onto
 * <html data-*> for headless checks (demo mode).
 */
const post = (message) => {
  document.documentElement.dataset[message.type] = message.message ?? 'true';
  try {
    window.webkit?.messageHandlers?.apmuly?.postMessage(message);
    window.chrome?.webview?.postMessage(message);
  } catch {
    // Not hosted in an app.
  }
};

/** Functions a host may call (Windows sends {fn, arg} web messages; macOS calls window.apmuly directly). */
const HOST_CALLS = new Set(['setTheme', 'setMode', 'setOptions', 'setStatus', 'setLyrics', 'setTrack', 'setArtwork',
  'setPalette', 'setFrame', 'setAppearance', 'nextVariant', 'setEffects', 'setPointer', 'toggleAppearance', 'cycleEffects']);
const VARIANT_KEY = 'apmuly.variant.';
const APPEARANCE_KEY = 'apmuly.appearance';
const FLIP_RATE = 7;

const storedAppearance = () => {
  try {
    const value = localStorage.getItem(APPEARANCE_KEY);
    return isAppearance(value) ? value : null;
  } catch {
    return null;
  }
};

window.addEventListener('error', (e) => post({ type: 'error', message: `${e.message} @ ${e.filename}:${e.lineno}` }));
window.addEventListener('unhandledrejection', (e) => post({ type: 'error', message: String(e.reason?.stack ?? e.reason) }));

const parse = (json) => {
  try {
    return JSON.parse(json);
  } catch (error) {
    post({ type: 'error', message: `Bad payload: ${error}` });
    return null;
  }
};

/** Keeps a Map bounded (oldest entries dropped first). */
const remember = (map, key, value) => {
  map.delete(key);
  map.set(key, value);
  while (map.size > MAX_TRACKED) map.delete(map.keys().next().value);
};

async function loadFonts() {
  const loader = new FontLoader();
  const entries = await Promise.all(Object.entries(FONTS).map(async ([name, url]) => [name, new WordFactory(await loader.loadAsync(url))]));
  return Object.fromEntries(entries);
}

async function boot() {
  const fonts = await loadFonts();
  const stage = new Stage(document.getElementById('stage'));
  const sparkles = new Sparkles();
  stage.scene.add(sparkles.points);

  const decks = new Decks();
  let pulse = 0;
  let pulseTarget = 0;
  let beatPending = false;
  let beatState = initialBeat();
  let lastEnergySeq = -1;
  let bandTargets = [];
  let bands = [];
  let level = 0;
  /** 'visualizer' draws lyrics in 3D; 'lyrics' shows the lyrics sheet; 'none' shows no lyrics, just the cover. */
  let mode = 'visualizer';
  let forwardKeys = false;
  /** Lyrics mode drawn by the page (the host may draw its own instead). */
  let sheetEnabled = false;
  /** Live singer pacing (the host can switch it off). */
  let livePacing = true;
  const sheet = new LyricsSheet();
  const cover = new CoverCard();
  const caption = new CaptionCard();
  /** The song-name button cycles the view; the host is told so it can remember the choice. */
  const modeButton = new ModeButton((next) => {
    mode = next;
    modeButton.announce(next);
    post({ type: 'mode', message: next });
  });
  /** The viewer's dark / light pick (null = each theme's own look). */
  const urlLook = new URLSearchParams(location.search).get('appearance');
  let appearancePick = isAppearance(urlLook) ? urlLook : storedAppearance();
  let flip = 0;
  let themeName = null;
  let lastSongID = null;
  const appearanceOf = () => effectiveAppearance(appearancePick, themeName);
  const pickAppearance = (name) => {
    if (!isAppearance(name)) return;
    appearancePick = name;
    try { localStorage.setItem(APPEARANCE_KEY, name); } catch { /* not persisted */ }
  };
  const variantOf = (name) => {
    const fromUrl = new URLSearchParams(location.search).get('variant');
    if (fromUrl) return fromUrl;
    try { return localStorage.getItem(VARIANT_KEY + name); } catch { return null; }
  };
  const cycleVariant = () => {
    const Theme = THEMES[themeName];
    if (!Theme?.variants?.length || !theme) return;
    const next = Theme.variants[(Theme.variants.indexOf(theme.variant) + 1) % Theme.variants.length];
    theme.setVariant(next);
    try { localStorage.setItem(VARIANT_KEY + themeName, next); } catch { /* not persisted */ }
  };
  const variantButton = new VariantButton(() => cycleVariant());
  const appearanceToggle = new AppearanceToggle(() => pickAppearance(otherAppearance(appearanceOf())));
  // Live singer pacing: vocal onsets in the music move estimated word times onto the singer.
  const onsets = new OnsetDetector();
  const pacers = new Map();
  const pacerFor = (trackID) => {
    if (!pacers.has(trackID)) {
      const pacer = new WordPacer();
      pacer.enabled = livePacing;
      remember(pacers, trackID, pacer);
    }
    return pacers.get(trackID);
  };
  const cycleEffects = () => {
    stage.effects.setPreset(nextPreset(stage.effects.preset));
    modeButton.announce(EFFECT_LABELS[stage.effects.preset]);
  };
  // The pointer (mouse) stirs themes that react to it. The Mac host can't deliver mouse events to the page,
  // so it sends setPointer instead.
  const pointerTo = (x, y, down = false) => theme?.pointer?.(x, y, down);
  window.addEventListener('pointermove', (e) => pointerTo(e.clientX, e.clientY));
  window.addEventListener('pointerdown', (e) => pointerTo(e.clientX, e.clientY, true));
  document.addEventListener('pointerleave', () => pointerTo(null, null));
  window.addEventListener('keydown', (e) => {
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'v' || e.key === 'V')) {
      cycleVariant();
      return;
    }
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'f' || e.key === 'F')) {
      cycleEffects();
      return;
    }
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'd' || e.key === 'D')) {
      pickAppearance(otherAppearance(appearanceOf()));
      return;
    }
    if (!forwardKeys || e.repeat || e.metaKey || e.altKey) return;
    post({ type: 'key', message: e.ctrlKey ? `ctrl+${e.key.toLowerCase()}` : e.key });
    e.preventDefault();
  });

  const engine = {
    stage,
    fonts,
    sparkles,
    /** Press, Signal and Relief draw their own light looks; the other themes are flipped by the stage. */
    get light() { return appearanceOf() === 'light'; },
    tracks: new Map(),
    artwork: new Map(),
    palettes: new PaletteStore(MAX_TRACKED),
    kick: (amount) => { pulseTarget = Math.max(pulseTarget, amount); },
  };

  let theme = null;
  /** The palette last handed to the theme (re-sent when the song or its colours change). */
  let shownPalette = null;
  /** Switches themes; if the new one fails to start, the previous one is restored. */
  const useTheme = (name) => {
    if (!isTheme(name) || name === themeName) return;
    const previous = themeName;
    theme?.deactivate();
    let next = null;
    try {
      next = new THEMES[name](engine);
      next.activate();
      const saved = variantOf(name);
      if (saved) next.setVariant(saved);
      theme = next;
      themeName = name;
    } catch (error) {
      try { next?.deactivate(); } catch { /* half-built theme: nothing more to free */ }
      post({ type: 'error', message: `Theme ${name} failed: ${error?.stack ?? error}` });
      theme = null;
      themeName = null;
      if (previous && previous !== name) useTheme(previous);
      return;
    }
    shownPalette = null;
  };
  useTheme(new URLSearchParams(location.search).get('theme') ?? DEFAULT_THEME);
  if (!theme) useTheme(DEFAULT_THEME);

  const now = () => performance.now() / 1000;

  window.apmuly = {
    /**
     * Host options: `forwardKeys` sends key presses to the host as {type: 'key'} messages (Windows);
     * `sheet` draws Lyrics mode in the page.
     */
    setOptions(json) {
      const options = parse(json);
      if (options && typeof options.forwardKeys === 'boolean') forwardKeys = options.forwardKeys;
      if (options && typeof options.sheet === 'boolean') sheetEnabled = options.sheet;
      if (options && typeof options.pacing === 'boolean') {
        livePacing = options.pacing;
        pacers.forEach((pacer) => { pacer.enabled = livePacing; });
      }
    },
    /** Status text when there's nothing else to show (hosts that can't overlay native views). */
    setStatus(json) {
      const status = parse(json);
      if (!status) return;
      sheet.setStatus(typeof status.title === 'string' ? status.title : '', typeof status.detail === 'string' ? status.detail : '');
    },
    setTheme(name) {
      useTheme(name);
    },
    /** The host can set the look too ("dark" / "light"). */
    setAppearance(name) {
      pickAppearance(name);
    },
    nextVariant() {
      cycleVariant();
    },
    /** The host picks an effects preset ("all" / "glass" / "off"). */
    setEffects(name) {
      if (isPreset(name)) stage.effects.setPreset(name);
    },
    /** The host's mouse: {"x": css px, "y": css px from the top, "down": bool}, or {"x": null} when it leaves. */
    setPointer(json) {
      const p = parse(json);
      if (!p) return;
      const x = Number.isFinite(p.x) ? p.x : null;
      const y = Number.isFinite(p.y) ? p.y : null;
      // The Mac web view can't take clicks itself, so a click is delivered to the button under it.
      if (p.down === true && x !== null && y !== null) document.elementFromPoint(x, y)?.closest?.('button')?.click();
      pointerTo(x, y, p.down === true);
    },
    /** Keys the Mac host forwards (its web view never takes keyboard focus). */
    toggleAppearance() {
      pickAppearance(otherAppearance(appearanceOf()));
    },
    cycleEffects() {
      cycleEffects();
    },
    setPalette(json) {
      const payload = parse(json);
      const palette = readPalette(payload);
      if (payload?.trackID && palette) engine.palettes.set(payload.trackID, palette);
    },
    setMode(name) {
      if (isMode(name)) mode = name;
    },
    setLyrics(json) {
      const doc = parse(json);
      if (doc?.trackID && Array.isArray(doc.lines)) decks.setLyrics(doc);
    },
    setTrack(json) {
      const t = parse(json);
      if (!t?.trackID || typeof t.title !== 'string') return;
      const source = typeof t.source === 'string' ? t.source.slice(0, 40) : '';
      remember(engine.tracks, t.trackID, { title: t.title, artist: String(t.artist ?? ''), lyrics: String(t.lyrics ?? 'loading'), source });
    },
    setArtwork(json) {
      const a = parse(json);
      if (!a?.trackID || typeof a.url !== 'string' || !a.url.startsWith('data:image/')) return;
      remember(engine.artwork, a.trackID, a.url);
    },
    setFrame(json) {
      const f = parse(json);
      if (!f || !Array.isArray(f.decks)) return;
      decks.setFrame(f.decks, now());
      const energy = f.energy;
      if (energy && energy.seq !== lastEnergySeq) {
        lastEnergySeq = energy.seq;
        const result = detectBeat(beatState, Number(energy.bass) || 0, now());
        beatState = result.state;
        if (result.beat) beatPending = true;
        if (Array.isArray(energy.bands)) {
          const raw = energy.bands.map((b) => Math.min(1, Math.max(0, Number(b) || 0)));
          bandTargets = raw;
          const current = f.decks.find((d) => d.role === 'current');
          if (onsets.push(raw, now()) && current && decks.lyrics.has(current.trackID)) {
            const at = decks.positionOf(current.trackID, now());
            if (at !== null) pacerFor(current.trackID).observe(at);
          }
        }
        level = Number(energy.level) || 0;
      }
    },
  };

  let last = now();
  /** One bad frame must never stop the stage: report it (once per message) and keep rendering. */
  let lastError = '';
  function tick() {
    try {
      frame();
    } catch (error) {
      const message = String(error?.stack ?? error);
      if (message !== lastError) post({ type: 'error', message });
      lastError = message;
    } finally {
      requestAnimationFrame(tick);
    }
  }

  function frame() {
    const t = now();
    const dt = Math.min(MAX_DT, t - last);
    last = t;
    const beat = beatPending;
    beatPending = false;
    pulseTarget = beat ? 1 : decayPulse(pulseTarget, dt);
    pulse = damp(pulse, pulseTarget, PULSE_ATTACK, dt);
    bands = bandTargets.map((target, i) => damp(bands[i] ?? 0, target, target > (bands[i] ?? 0) ? BAND_ATTACK : BAND_RELEASE, dt));

    const paced = decks.frame(t, dt).map((d) => (d.doc ? { ...d, doc: pacerFor(d.trackID).apply(d.doc, d.position) } : d));
    // Outside visualizer mode the theme gets no lyric documents: its text animates out, the scene keeps going.
    const frameDecks = mode !== 'visualizer' ? paced.map((d) => ({ ...d, doc: null })) : paced;
    const current = paced.find((d) => d.role === 'current');
    // Until a new song's colours are ready, keep the previous song's (no flash of the fallback).
    const palette = engine.palettes.has(current?.trackID) ? engine.palettes.get(current.trackID) : shownPalette ?? FALLBACK_PALETTE;
    if (palette !== shownPalette) {
      theme?.setPalette(palette, shownPalette === null);
      shownPalette = palette;
    }
    theme?.update({ now: t, dt, pulse, beat, bands, level, mode, decks: frameDecks });
    sheet.update(sheetEnabled && mode === 'lyrics', current ?? null, palette);
    const appearance = appearanceOf();
    const ownLook = THEMES[themeName]?.ownsAppearance;
    flip = damp(flip, ownLook ? 0 : flipAmount(appearance, themeName), FLIP_RATE, dt);
    stage.setFlip(flip < 0.004 ? 0 : flip > 0.996 ? 1 : flip);
    document.body.classList.toggle('light', appearance === 'light');
    appearanceToggle.update(appearance);
    variantButton.update(theme?.constructor.variants?.length ? theme.constructor.labels[theme.variant] ?? theme.variant : null);
    const track = current ? engine.tracks.get(current.trackID) ?? null : null;
    modeButton.update(track?.title ?? '', mode);
    cover.update(mode === 'none' && !THEMES[themeName]?.showsCover, track, current ? engine.artwork.get(current.trackID) ?? null : null, palette.highlight);
    caption.update(mode === 'none' && Boolean(THEMES[themeName]?.showsCover), theme?.constructor.layoutKind ?? null, track, theme?.captionAnchor ?? null, theme?.field?.inks, theme?.field?.palette, appearance === 'light');
    sheet.suppressStatus(mode === 'none' && Boolean(current));
    sparkles.update(dt);
    const songID = current?.trackID ?? null;
    if (songID && lastSongID && songID !== lastSongID && !THEMES[themeName]?.morphs) stage.startTransition(palette.highlight, appearance === 'light');
    if (songID) lastSongID = songID;
    const size = stage.renderer.getDrawingBufferSize(new THREE.Vector2());
    stage.effects.update({
      dt, now: t, light: appearance === 'light', palette, size: { width: size.x, height: size.y },
      panel: theme?.avoid?.panel ?? null, text: theme?.avoid?.text ?? null, gradientIgnoresText: theme?.constructor.gradientIgnoresText === true,
      allowsGradient: theme?.constructor.allowsGradient !== false,
    });
    stage.render(dt);
  }
  requestAnimationFrame(tick);

  window.chrome?.webview?.addEventListener('message', (event) => {
    const { fn, arg } = event.data ?? {};
    if (HOST_CALLS.has(fn)) window.apmuly[fn](arg);
  });

  const params = new URLSearchParams(location.search);
  if (params.has('saver')) document.body.classList.add('saver');
  if (params.has('effects')) window.apmuly.setEffects(params.get('effects'));
  if (params.has('demo')) {
    startDemo(window.apmuly, { startAt: Number(params.get('t') ?? 0), lyrics: !params.has('nolyrics'), mode: params.get('mode') ?? 'visualizer', swapAt: params.has('swap') ? Number(params.get('swap')) : null, nextSongAt: params.has('song') ? Number(params.get('song')) : null });
    // Headless checks read the pacer's state from <html data-pacer>.
    setInterval(() => {
      const pacer = pacers.get('demo-track');
      if (pacer) document.documentElement.dataset.pacer = JSON.stringify({ latency: pacer.latency, paced: pacer.starts.size });
    }, 500);
  }
  post({ type: 'ready' });
}

boot().catch((error) => post({ type: 'error', message: String(error?.stack ?? error) }));
