import { MODE_LABELS, nextMode } from './core/modes.js';

const IDLE_MS = 3000;
const TOAST_MS = 1400;

const css = `
  #mode-button { position: fixed; top: 18px; left: 50%; transform: translateX(-50%); max-width: min(70vw, 640px);
    padding: 8px 18px; border: 0; border-radius: 999px; cursor: pointer; z-index: 20;
    font: 700 clamp(13px, 1.3vw, 16px)/1.2 -apple-system, "SF Pro Rounded", "Segoe UI Variable Display", "Segoe UI", sans-serif;
    color: rgba(255,255,255,0.92); background: rgba(20,20,24,0.45); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); opacity: 0; pointer-events: none;
    transition: opacity 0.4s ease, background 0.2s; }
  #mode-button.present { opacity: 0.55; pointer-events: auto; }
  #mode-button.present.active, #mode-button.present:hover { opacity: 1; }
  #mode-button:hover { background: rgba(40,40,48,0.65); }
  #mode-button:focus-visible { outline: 2px solid rgba(255,255,255,0.8); }
  body.light #mode-button { color: rgba(20,20,20,0.9); background: rgba(240,240,236,0.6); }
  #mode-toast { position: fixed; top: 58px; left: 50%; transform: translateX(-50%); z-index: 20; pointer-events: none;
    font: 600 12px/1 -apple-system, "Segoe UI", sans-serif; letter-spacing: 0.04em; text-transform: uppercase;
    color: rgba(255,255,255,0.85); text-shadow: 0 1px 8px rgba(0,0,0,0.6); opacity: 0; transition: opacity 0.3s; }
  #mode-toast.visible { opacity: 1; }
  body.light #mode-toast { color: rgba(20,20,20,0.8); text-shadow: none; }
`;

/**
 * A pill that shows only the name of the song playing. Clicking it cycles the view:
 * lyric visualizer → lyrics → no lyrics. It stays faint when idle and brightens with the mouse.
 */
export class ModeButton {
  /** @param {(mode: string) => void} onChange called with the new mode after a click */
  constructor(onChange) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    this.button = Object.assign(document.createElement('button'), { id: 'mode-button', type: 'button' });
    this.toast = Object.assign(document.createElement('div'), { id: 'mode-toast' });
    document.body.append(this.button, this.toast);
    this.mode = 'visualizer';
    this.title = '';
    this.onChange = onChange;
    this.button.addEventListener('click', () => {
      this.onChange(nextMode(this.mode));
      this.button.blur();
    });
    window.addEventListener('mousemove', () => this.#wake());
  }

  #wake() {
    this.button.classList.add('active');
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.button.classList.remove('active'), IDLE_MS);
  }

  /** Shows the new mode's name (or any short text) for a moment. */
  announce(mode) {
    this.toast.textContent = MODE_LABELS[mode] ?? (typeof mode === 'string' && !(mode in MODE_LABELS) ? mode : '');
    this.toast.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.classList.remove('visible'), TOAST_MS);
  }

  /** @param {string} title current song's name ('' hides the button) */
  update(title, mode) {
    this.mode = mode;
    if (title !== this.title) {
      this.title = title;
      this.button.textContent = title;
      this.button.classList.toggle('present', title !== '');
    }
    const label = `Click to switch view — now: ${MODE_LABELS[mode]}`;
    if (this.button.title !== label) this.button.title = label;
  }
}
