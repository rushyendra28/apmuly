// A small ☾ / ☀ button (top right) that switches every theme between its dark and light looks.

const css = `
  #appearance-toggle { position: fixed; top: 16px; right: 18px; width: 34px; height: 34px; border: 0; border-radius: 50%;
    cursor: pointer; z-index: 20; display: grid; place-items: center; font-size: 16px; line-height: 1; padding: 0;
    color: rgba(255,255,255,0.92); background: rgba(20,20,24,0.45); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
    opacity: 0.45; transition: opacity 0.4s ease, background 0.2s; }
  #appearance-toggle.active, #appearance-toggle:hover { opacity: 1; }
  #appearance-toggle:focus-visible { outline: 2px solid rgba(255,255,255,0.8); }
  body.light #appearance-toggle { color: rgba(20,20,20,0.9); background: rgba(240,240,236,0.6); }
`;

export class AppearanceToggle {
  /** @param {() => void} onToggle */
  constructor(onToggle) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    this.button = Object.assign(document.createElement('button'), { id: 'appearance-toggle', type: 'button' });
    document.body.append(this.button);
    this.button.addEventListener('click', () => { onToggle(); this.button.blur(); });
    window.addEventListener('mousemove', () => {
      this.button.classList.add('active');
      clearTimeout(this.idle);
      this.idle = setTimeout(() => this.button.classList.remove('active'), 3000);
    });
    this.shown = null;
  }

  /** Shows the look you'd switch to. */
  update(appearance) {
    if (appearance === this.shown) return;
    this.shown = appearance;
    this.button.textContent = appearance === 'light' ? '☾' : '☀';
    this.button.title = appearance === 'light' ? 'Switch to the dark look (D)' : 'Switch to the light look (D)';
    this.button.setAttribute('aria-label', this.button.title);
  }
}
