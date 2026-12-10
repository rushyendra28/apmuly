import { COMMON, FULLSCREEN_VERTEX } from './common.js';

// Glyph = an interactive ASCII field. The window is a grid of character cells; each cell picks a glyph from a
// brightness ramp (atlas texture) and its colour from the cover. The cover is drawn as characters in the panel;
// the lyric letters (a mask texture) part the field and are filled with glyphs in the cover's colours.
// The pointer pushes and lights the cells under it; a click sends a ring through the field.

export const GLYPH_RAMP = ' .:-=+*x%#@W';

export const GLYPH_VERTEX = FULLSCREEN_VERTEX;

export const GLYPH_FRAGMENT = `
  uniform sampler2D uCover, uAtlas, uText;
  uniform vec2 uRes, uMouse;
  uniform vec4 uPanel, uStrip;
  uniform vec3 uClick;
  uniform vec3 uInk, uAccent, uTint, uPalA, uPalB;
  uniform float uLo, uHi;
  uniform float uDpr, uTime, uPulse, uLevel, uDay, uVariant, uTextAmt, uRise, uMouseAmt;
  varying vec2 vUv;
  ${COMMON}
  const float RAMP = ${GLYPH_RAMP.length}.0;

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // A slow flowing field (domain-warped noise) for the space around the picture.
  float flow(vec2 p, float t) {
    vec2 q = vec2(vnoise(p + t * 0.15), vnoise(p + vec2(5.2, 1.3) - t * 0.12));
    return vnoise(p * 1.4 + 2.2 * q + t * 0.05);
  }
  float glyphAlpha(float index, vec2 cuv) {
    return texture2D(uAtlas, vec2((index + clamp(cuv.x, 0.04, 0.96)) / RAMP, cuv.y)).r;
  }
  float inRect(vec2 uv) { return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); }

  void main() {
    float cellH = max(11.0 * uDpr, uRes.y / 52.0);
    vec2 cs = vec2(cellH * 0.56, cellH);
    vec2 px = vUv * uRes;
    vec2 cell = floor(px / cs);
    vec2 cuv = fract(px / cs);
    vec2 cc = (cell + 0.5) * cs;

    // The pointer pushes cells away from it, and a click sends a ring outward.
    vec2 away = cc - uMouse;
    float reach = cellH * 7.0;
    float near = exp(-dot(away, away) / (reach * reach)) * uMouseAmt;
    vec2 sampleAt = cc + normalize(away + 0.001) * near * cellH * 3.2;
    float clickAge = uClick.z;
    float ring = exp(-pow((length(cc - uClick.xy) - clickAge * cellH * 26.0) / (cellH * 2.6), 2.0)) * exp(-clickAge * 1.7) * step(0.0, clickAge);

    vec2 puv = (sampleAt - uPanel.xy) / uPanel.zw;
    float inP = inRect(puv);
    vec3 cov = texture2D(uCover, clamp(puv, 0.001, 0.999), 1.5).rgb;
    float lum = clamp((sqrt(max(luma(cov), 0.0)) - uLo) / max(uHi - uLo, 0.05), 0.0, 1.0);
    float bg = flow(cc / (cellH * 9.0), uTime);

    float v;
    vec3 tint;
    if (uVariant < 0.5) {
      // Portrait: the picture as characters; the space around it is a dim drifting field.
      v = inP > 0.5 ? 0.1 + lum * 0.9 : bg * 0.13;
      tint = inP > 0.5 ? clamp(cov * 1.5 + 0.06, 0.0, 1.0) : mix(uPalA, uPalB, bg);
    } else if (uVariant < 1.5) {
      // Rain: columns of characters fall, and the picture is revealed in their trails.
      float col = cell.x;
      float speed = 0.18 + 0.5 * hash21(vec2(col, 3.0));
      float head = fract(uTime * speed + hash21(vec2(col, 9.0)));
      float row = cc.y / uRes.y;
      float trail = exp(-mod(head - row + 1.0, 1.0) * (3.0 + 4.0 * hash21(vec2(col, 5.0))));
      float lit = trail * (0.5 + 0.5 * uPulse);
      v = inP > 0.5 ? mix(0.05, lum, 0.22 + 0.78 * lit) * (0.35 + 0.65 * lit + 0.25) : lit * 0.55;
      tint = inP > 0.5 ? mix(cov, uPalA, 0.25 * (1.0 - lit)) : mix(uPalB, uPalA, lit);
    } else {
      // Field: the whole window flows; the picture only tints it.
      float f = flow(cc / (cellH * 7.0), uTime * 1.6);
      v = f * 0.85 + (inP > 0.5 ? lum * 0.25 : 0.0);
      tint = mix(mix(uPalB, uPalA, f), inP > 0.5 ? cov : uPalA, inP * 0.5);
    }
    v = v * mix(0.55, 1.0, uRise) * (1.0 + 0.3 * uPulse + 0.2 * uLevel);
    v += near * 0.55 * (0.6 + 0.4 * sin(length(away) / cellH * 1.6 - uTime * 5.0));
    v += ring * 0.8;

    // Lyric letters part the field around them.
    vec2 suv = (px - uStrip.xy) / uStrip.zw;
    vec2 sc = (cc - uStrip.xy) / uStrip.zw;
    float textAmt = uTextAmt * inRect(sc);
    vec2 tapStep = cs / uStrip.zw * 1.6;
    float around = 0.0;
    around = max(around, texture2D(uText, sc + vec2(tapStep.x, 0.0)).r + texture2D(uText, sc + vec2(tapStep.x, 0.0)).g);
    around = max(around, texture2D(uText, sc - vec2(tapStep.x, 0.0)).r + texture2D(uText, sc - vec2(tapStep.x, 0.0)).g);
    around = max(around, texture2D(uText, sc + vec2(0.0, tapStep.y)).r + texture2D(uText, sc + vec2(0.0, tapStep.y)).g);
    around = max(around, texture2D(uText, sc - vec2(0.0, tapStep.y)).r + texture2D(uText, sc - vec2(0.0, tapStep.y)).g);
    v *= 1.0 - 0.88 * clamp(around, 0.0, 1.0) * textAmt;

    float index = floor(clamp(v, 0.0, 0.999) * RAMP);
    float g = glyphAlpha(index, cuv);

    // Dark: glowing characters on near-black. Light: dark characters on paper.
    vec3 night = tint * (0.45 + 1.1 * v) * g;
    vec3 base = mix(vec3(0.012, 0.014, 0.02) + uPalB * 0.03, vec3(0.955, 0.945, 0.92), uDay);
    vec3 ink = mix(night, tint * 0.38 * g * (1.0 + v), uDay);
    vec3 col = mix(base, base + ink * mix(1.0, 1.0, uDay), step(0.5, index) * g);
    col = mix(col, mix(col, ink + base * (1.0 - g), g), uDay);

    // The letters: sharp shapes filled with glyphs, accent on the word being sung.
    vec4 tm = texture2D(uText, suv) * inRect(suv);
    float fill = glyphAlpha(10.0, cuv);
    vec3 letter = mix(uInk, uAccent, tm.b);
    vec3 solid = letter * (0.7 + 0.3 * fill);
    vec3 ghost = mix(base, uInk, 0.38);
    col = mix(col, ghost, clamp(tm.g, 0.0, 1.0) * 0.55 * uTextAmt);
    col = mix(col, solid, clamp(tm.r, 0.0, 1.0) * uTextAmt);
    col += uAccent * tm.b * tm.r * 0.12 * uTextAmt * (1.0 + uPulse);

    float vig = smoothstep(1.4, 0.35, length((vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
    col *= mix(0.7, 1.0, vig);
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }`;
