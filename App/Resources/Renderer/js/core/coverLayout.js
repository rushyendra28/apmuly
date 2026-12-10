// Where the cover and the lyrics go in the Press, Signal, Relief and Glyph themes. Lyrics never sit on the
// picture: each theme has its own region for them, and "No lyrics" slides the cover to the middle
// with room beneath it for the song's name. Rectangles are in pixels, origin at the lower left.

/** Boxes are [left, bottom, right, top] as fractions of the window. */
const BOXES = {
  press: {
    wide: { panel: [0.05, 0.1, 0.5, 0.9], text: [0.54, 0.14, 0.95, 0.86] },
    tall: { panel: [0.08, 0.38, 0.92, 0.94], text: [0.08, 0.05, 0.92, 0.34] },
    none: { panel: [0.1, 0.24, 0.9, 0.92] },
  },
  signal: {
    any: { panel: [0.12, 0.28, 0.88, 0.95], text: [0.1, 0.05, 0.9, 0.24] },
    none: { panel: [0.1, 0.24, 0.9, 0.93] },
  },
  relief: {
    any: { panel: [0.1, 0.28, 0.9, 0.95], text: [0.1, 0.05, 0.9, 0.24] },
    none: { panel: [0.1, 0.24, 0.9, 0.93] },
  },
  // Glyph: the whole window is characters; the cover is drawn as ASCII in the panel and the lyrics are
  // built from letters in the strip below it.
  glyph: {
    any: { panel: [0.2, 0.38, 0.8, 0.97], text: [0.05, 0.03, 0.95, 0.35] },
    none: { panel: [0.1, 0.24, 0.9, 0.93] },
  },
};
export const LAYOUT_KINDS = Object.keys(BOXES);
/** Windows at least this wide (width / height) put Press's lyrics beside the print. */
const WIDE = 1.2;

const rect = (W, H, [l, b, r, t]) => ({ x: l * W, y: b * H, w: (r - l) * W, h: (t - b) * H });

/** The largest rectangle of the picture's shape that fits in `box`, centred in it. */
export function fit(box, aspect) {
  let w = box.w;
  let h = w / aspect;
  if (h > box.h) { h = box.h; w = h * aspect; }
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/**
 * @param {'press'|'signal'|'relief'|'glyph'} kind
 * @returns {{lyrics: {panel: object, text: object}, none: {panel: object, text: object}}}
 */
export function coverLayout(kind, W, H, aspect) {
  const set = BOXES[kind];
  const lyricsBoxes = kind === 'press' ? (W / H >= WIDE ? set.wide : set.tall) : set.any;
  const text = rect(W, H, lyricsBoxes.text);
  return {
    lyrics: { panel: fit(rect(W, H, lyricsBoxes.panel), aspect), text },
    none: { panel: fit(rect(W, H, set.none.panel), aspect), text },
  };
}

const lerp = (a, b, t) => a + (b - a) * t;

/** The layout `amount` of the way (0…1) from the lyrics view to the no-lyrics view. */
export function blendLayout(layout, amount) {
  const a = layout.lyrics.panel;
  const b = layout.none.panel;
  const t = Math.min(1, Math.max(0, amount));
  return {
    panel: { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) },
    text: layout.lyrics.text,
  };
}

/** Where the song's name goes in "No lyrics": under the picture, in CSS pixels from the top left. */
export function captionAnchor(panel, W, H, dpr, gap = 16) {
  return { cx: (panel.x + panel.w / 2) / dpr, top: (H - panel.y) / dpr + gap, width: Math.max(160, panel.w / dpr) };
}
