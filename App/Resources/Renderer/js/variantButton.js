// A small pill (top right, beside the dark/light button) naming the current style of themes that have
// several, e.g. Press: Risograph / Dither. Clicking or pressing V moves to the next.

const css = `
  #variant-button { position: fixed; top: 16px; right: 62px; height: 34px; padding: 0 14px; border: 0; border-radius: 999px;
    cursor: pointer; z-index: 20; font: 700 12px/1 -apple-system, "SF Pro Rounded", "Segoe UI", sans-serif; letter-spacing: 0.03em;
    color: rgba(255,255,255,0.92); background: rgba(20,20,24,0.45); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
    opacity: 0; pointer-events: none; transition: opacity 0.4s ease, background 0.2s; }
  #variant-button.present { opacity: 0.45; pointer-events: auto; }
  #variant-button.present.active, #variant-button.present:hover { opacity: 1; }
  #variant-button:focus-visible { outline: 2px solid rgba(255,255,255,0.8); }
  body.light #variant-button { color: rgba(20,20,20,0.9); background: rgba(240,240,236,0.6); }
`;

export class VariantButton {
  /** @param {() => void} onNext */
  constructor(onNext) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    this.button = Object.assign(document.createElement('button'), { id: 'variant-button', type: 'button' });
    document.body.append(this.button);
    this.button.addEventListener('click', () => { onNext(); this.button.blur(); });
    window.addEventListener('mousemove', () => {
      this.button.classList.add('active');
      clearTimeout(this.idle);
      this.idle = setTimeout(() => this.button.classList.remove('active'), 3000);
    });
    this.label = null;
  }

  /** @param {string|null} label the current style's name, or null for themes with a single style */
  update(label) {
    if (label === this.label) return;
    this.label = label;
    this.button.textContent = label ?? '';
    this.button.classList.toggle('present', label !== null);
    if (label !== null) this.button.title = 'Next style (V)';
  }
}
