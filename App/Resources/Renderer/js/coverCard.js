// "No lyrics" mode: the song's cover art, large, over the dimmed scene with its title and artist.

const css = `
  #cover { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 2.2vh; pointer-events: none; opacity: 0; transition: opacity 0.5s ease; z-index: 5;
    background: #07070a; overflow: hidden; }
  #cover .cover-bg { position: absolute; inset: -12%; background-size: cover; background-position: center;
    filter: blur(70px) saturate(1.6) brightness(0.5); transform: scale(1.1); animation: cover-drift 40s ease-in-out infinite alternate; }
  #cover::after { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at center, rgba(0,0,0,0) 30%, rgba(0,0,0,0.65)); }
  #cover > :not(.cover-bg) { position: relative; z-index: 1; }
  body.light #cover { background: #efece6; }
  body.light #cover .cover-bg { filter: blur(70px) saturate(1.4) brightness(1.45); opacity: 0.75; }
  body.light #cover::after { background: radial-gradient(ellipse at center, rgba(255,255,255,0) 35%, rgba(255,255,255,0.55)); }
  body.light #cover .cover-title { color: #17171a; }
  body.light #cover .cover-artist { color: rgba(23,23,26,0.62); }
  body.light #cover img { box-shadow: 0 30px 70px rgba(40,30,20,0.3); }
  @keyframes cover-drift { from { transform: scale(1.1) translate(-2%, -1%); } to { transform: scale(1.25) translate(2%, 1.5%); } }
  #cover.visible { opacity: 1; }
  #cover img { width: min(58vh, 70vw); height: min(58vh, 70vw); object-fit: cover; border-radius: 14px;
    box-shadow: 0 30px 80px rgba(0,0,0,0.55), 0 0 90px var(--glow, rgba(255,255,255,0.15)); }
  #cover .cover-title { font: 800 clamp(20px, 3vw, 38px)/1.1 -apple-system, "SF Pro Rounded", "Segoe UI Variable Display", "Segoe UI", sans-serif;
    color: #fff; text-align: center; max-width: 80vw; }
  #cover .cover-artist { font: 600 clamp(13px, 1.6vw, 20px)/1.2 -apple-system, "Segoe UI", sans-serif; color: rgba(255,255,255,0.65); }
  #cover .cover-blank { width: min(58vh, 70vw); height: min(58vh, 70vw); border-radius: 14px; background: rgba(255,255,255,0.08); }
`;

export class CoverCard {
  constructor() {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    this.root = Object.assign(document.createElement('div'), { id: 'cover' });
    this.image = null;
    this.blank = Object.assign(document.createElement('div'), { className: 'cover-blank' });
    this.title = Object.assign(document.createElement('div'), { className: 'cover-title' });
    this.artist = Object.assign(document.createElement('div'), { className: 'cover-artist' });
    this.bg = Object.assign(document.createElement('div'), { className: 'cover-bg' });
    this.root.append(this.bg, this.blank, this.title, this.artist);
    document.body.append(this.root);
    this.url = null;
  }

  /** @param {{title: string, artist: string}|null} track @param {string|null} url cover data: URL */
  update(visible, track, url, glow) {
    this.root.classList.toggle('visible', visible && Boolean(track));
    if (!visible || !track) return;
    this.title.textContent = track.title;
    this.artist.textContent = track.artist;
    this.root.style.setProperty('--glow', `${glow}66`);
    if (url === this.url) return;
    this.url = url;
    this.bg.style.backgroundImage = url ? `url("${url}")` : 'none';
    if (!url) {
      this.image?.replaceWith(this.blank);
      this.image = null;
      return;
    }
    const image = Object.assign(new Image(), { src: url, alt: `Cover of ${track.title}` });
    (this.image ?? this.blank).replaceWith(image);
    this.image = image;
  }
}
