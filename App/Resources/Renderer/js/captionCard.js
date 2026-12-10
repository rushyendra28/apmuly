import { lyricColors } from './core/lyricColors.js';

// "No lyrics" in the cover themes: the cover slides up and the song's name sits beneath it, set in the
// theme's own voice — a riso stamp (Press), a terminal readout (Signal), a map title block (Relief).

const css = `
  #caption { position: fixed; z-index: 6; pointer-events: none; opacity: 0; transform: translate(-50%, 10px);
    transition: opacity 0.5s ease, transform 0.5s ease; text-align: center; }
  #caption.visible { opacity: 1; transform: translate(-50%, 0); }
  #caption .cap-title { overflow-wrap: anywhere; }
  #caption.press .cap-title { font: 900 clamp(22px, 4.2vh, 46px)/1 "Arial Black", "Helvetica Neue", Impact, sans-serif; letter-spacing: 0.02em;
    text-transform: uppercase; color: var(--ink1); text-shadow: 3px 3px 0 var(--ink2); }
  #caption.press .cap-artist { margin-top: 0.8em; font: 700 clamp(11px, 1.8vh, 17px)/1 "Helvetica Neue", Arial, sans-serif;
    letter-spacing: 0.28em; text-transform: uppercase; color: var(--ink2); }
  body:not(.light) #caption.press .cap-title { color: #f4efe6; text-shadow: 3px 3px 0 var(--ink2); }
  body:not(.light) #caption.press .cap-artist { color: #f4efe6; opacity: 0.8; }
  #caption.signal { text-align: left; font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: #5dffc4;
    padding: 1.2vh 1.6vw; border: 1px solid currentColor; background: rgba(0, 20, 16, 0.78); }
  #caption.signal .cap-head { font-size: clamp(10px, 1.5vh, 14px); letter-spacing: 0.2em; opacity: 0.7; }
  #caption.signal .cap-title { margin-top: 0.5em; font-weight: 700; font-size: clamp(18px, 3.4vh, 34px); }
  #caption.signal .cap-title::after { content: '\\2588'; margin-left: 0.15em; animation: cap-blink 1s steps(1) infinite; }
  #caption.signal .cap-artist { margin-top: 0.5em; font-size: clamp(11px, 1.8vh, 17px); opacity: 0.75; }
  #caption.signal .cap-artist::before { content: '// '; }
  body.light #caption.signal { color: #12306b; background: rgba(247, 249, 246, 0.9); }
  #caption.glyph { border-radius: 14px; text-align: left; font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: var(--cap-ink, #7ee8c8);
    padding: 1.2vh 1.6vw; border: 1px solid currentColor; background: rgba(2, 6, 8, 0.7); }
  #caption.glyph .cap-head { font-size: clamp(10px, 1.5vh, 14px); letter-spacing: 0.3em; opacity: 0.75; }
  #caption.glyph .cap-title { margin-top: 0.5em; font-weight: 800; font-size: clamp(18px, 3.4vh, 34px); letter-spacing: 0.06em; text-transform: uppercase; }
  #caption.glyph .cap-title::after { content: '_'; margin-left: 0.1em; animation: cap-blink 1s steps(1) infinite; }
  #caption.glyph .cap-artist { margin-top: 0.5em; font-size: clamp(11px, 1.8vh, 17px); opacity: 0.8; }
  #caption.glyph .cap-artist::before { content: '@ '; }
  body.light #caption.glyph { color: var(--cap-ink, #1c4a3e); background: rgba(247, 248, 244, 0.9); }
  @keyframes cap-blink { 50% { opacity: 0; } }
  #caption.relief { padding: 1.2vh 1.8vw; border: 2px solid currentColor; color: var(--cap-ink, #96e1ff); background: rgba(2, 8, 16, 0.82);
    font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; }
  #caption.relief .cap-title { font-style: italic; font-weight: 700; font-size: clamp(20px, 3.8vh, 38px); line-height: 1.1; }
  #caption.relief .cap-artist { margin-top: 0.5em; padding-top: 0.5em; border-top: 1px solid currentColor;
    font: 600 clamp(10px, 1.5vh, 14px)/1 ui-monospace, Menlo, Consolas, monospace; letter-spacing: 0.16em; text-transform: uppercase; }
  #caption.relief .cap-artist::before { content: 'Surveyed by '; opacity: 0.7; }
  #caption.relief .cap-scale { margin: 0.8em auto 0; width: 40%; height: 6px; border: 1px solid currentColor;
    background: linear-gradient(90deg, currentColor 50%, transparent 50%) 0 0 / 50% 100%; }
  body.light #caption.relief { color: var(--cap-ink, #402a18); background: rgba(250, 246, 237, 0.92); }
`;

const hex = (color) => (color ? `#${color.getHexString()}` : null);

export class CaptionCard {
  constructor() {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    this.root = Object.assign(document.createElement('div'), { id: 'caption' });
    this.head = Object.assign(document.createElement('div'), { className: 'cap-head', textContent: '▶ NOW SHOWING' });
    this.title = Object.assign(document.createElement('div'), { className: 'cap-title' });
    this.artist = Object.assign(document.createElement('div'), { className: 'cap-artist' });
    this.scale = Object.assign(document.createElement('div'), { className: 'cap-scale' });
    this.root.append(this.head, this.title, this.artist, this.scale);
    document.body.append(this.root);
    this.kind = null;
  }

  /**
   * @param {boolean} visible
   * @param {'press'|'signal'|'relief'|null} kind the theme's layout kind
   * @param {{title: string, artist: string}|null} track
   * @param {{cx: number, top: number, width: number}|null} anchor CSS px, beneath the cover
   * @param {THREE.Color[]|undefined} inks the cover's two inks (Press)
   */
  update(visible, kind, track, anchor, inks, palette = null, light = false) {
    const show = visible && Boolean(track && anchor && kind);
    this.root.classList.toggle('visible', show);
    if (!show) return;
    if (kind !== this.kind) {
      this.root.className = `${kind} visible`;
      this.kind = kind;
      this.head.style.display = kind === 'signal' || kind === 'glyph' ? '' : 'none';
      this.head.textContent = kind === 'glyph' ? '░▒▓ NOW PLAYING ▓▒░' : '\u25B6 NOW SHOWING';
      this.scale.style.display = kind === 'relief' ? '' : 'none';
    }
    this.title.textContent = track.title;
    this.artist.textContent = track.artist;
    this.root.style.left = `${anchor.cx}px`;
    this.root.style.top = `${anchor.top}px`;
    this.root.style.width = `${Math.round(anchor.width)}px`;
    const { ink: capInk, accent } = lyricColors(palette, light);
    this.root.style.setProperty('--cap-ink', palette ? `rgb(${(kind === 'glyph' ? accent : capInk).join(',')})` : '');
    this.root.style.setProperty('--ink1', hex(inks?.[0]) ?? '#222');
    this.root.style.setProperty('--ink2', hex(inks?.[1]) ?? '#e0457b');
  }
}
