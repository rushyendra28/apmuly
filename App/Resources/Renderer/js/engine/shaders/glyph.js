import { COMMON, FULLSCREEN_VERTEX } from './common.js';

// Glyph = an interactive ASCII field. The window is a grid of character cells; each cell picks a glyph from a
// brightness ramp (atlas texture) and takes its colour from the cover. The cover is drawn as characters in the
// panel: area-averaged per cell, with edges boosted and a tinted backing so the picture reads as a picture.
// The lyrics are a banner (one font pixel per cell, from the text texture) of dense characters; the field
// around them is dimmed so they stand out. The pointer pushes and lights cells; a click sends a ring through.

export const GLYPH_RAMP = ' .,:;-~+=*xo%#@W';
/** The atlas cell shape (width : height), matching the roughly 0.55 : 1 character cells. */
export const GLYPH_CELL_ASPECT = 0.55;

export const GLYPH_VERTEX = FULLSCREEN_VERTEX;

export const GLYPH_FRAGMENT = `
  uniform sampler2D uCover, uAtlas, uText;
  uniform vec2 uRes, uMouse, uCell;
  uniform vec4 uPanel, uStripCell;
  uniform vec3 uClick;
  uniform vec3 uInk, uAccent, uPalA, uPalB;
  uniform float uLo, uHi, uBias;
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
    return texture2D(uAtlas, vec2((index + clamp(cuv.x, 0.03, 0.97)) / RAMP, cuv.y)).r;
  }
  float inRect(vec2 uv) { return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); }
  // The cover's brightness at a point, stretched to use the full ramp.
  float coverLum(vec2 puv) {
    vec3 c = texture2D(uCover, clamp(puv, 0.001, 0.999), uBias).rgb;
    return clamp((sqrt(max(luma(c), 0.0)) - uLo) / max(uHi - uLo, 0.05), 0.0, 1.0);
  }

  void main() {
    vec2 cs = uCell;
    float cellH = cs.y;
    vec2 px = vUv * uRes;
    vec2 cell = floor(px / cs);
    vec2 cuv = fract(px / cs);
    vec2 cc = (cell + 0.5) * cs;

    // The pointer pushes cells away from it, and a click sends a ring outward.
    vec2 away = cc - uMouse;
    float reach = cellH * 6.0;
    float near = exp(-dot(away, away) / (reach * reach)) * uMouseAmt;
    vec2 sampleAt = cc + normalize(away + 0.001) * near * cellH * 2.6;
    float clickAge = uClick.z;
    float ring = exp(-pow((length(cc - uClick.xy) - clickAge * cellH * 26.0) / (cellH * 2.4), 2.0)) * exp(-clickAge * 1.7) * step(0.0, clickAge);

    vec2 puv = (sampleAt - uPanel.xy) / uPanel.zw;
    float inP = coverMask(sampleAt, uPanel);
    vec3 cov = texture2D(uCover, clamp(puv, 0.001, 0.999), uBias).rgb;
    float lum = coverLum(puv);
    // Edges (a brightness step between neighbouring cells) get denser characters so shapes stay crisp.
    vec2 st = cs / uPanel.zw * 0.9;
    float edge = abs(coverLum(puv + vec2(st.x, 0.0)) - coverLum(puv - vec2(st.x, 0.0)))
               + abs(coverLum(puv + vec2(0.0, st.y)) - coverLum(puv - vec2(0.0, st.y)));
    float bg = flow(cc / (cellH * 9.0), uTime);

    float v;
    vec3 tint;
    float backing;
    if (uVariant < 0.5) {
      // Portrait: the picture as characters; the space around it is a dim drifting field.
      v = mix(bg * 0.2, clamp(0.04 + lum * 0.86 + edge * 0.45, 0.0, 1.0), inP);
      tint = mix(mix(uPalA, uPalB, bg), cov, inP);
      backing = 0.32 * inP;
    } else if (uVariant < 1.5) {
      // Rain: columns of characters fall, and the picture is revealed in their trails.
      float col = cell.x;
      float speed = 0.16 + 0.45 * hash21(vec2(col, 3.0));
      float head = fract(uTime * speed + hash21(vec2(col, 9.0)));
      float row = cc.y / uRes.y;
      float trail = exp(-mod(head - row + 1.0, 1.0) * (3.0 + 4.0 * hash21(vec2(col, 5.0))));
      float lit = trail * (0.55 + 0.45 * uPulse);
      float pic = clamp(0.04 + lum * 0.86 + edge * 0.45, 0.0, 1.0);
      v = mix(lit * 0.6, mix(pic * 0.55, pic, lit), inP);
      tint = mix(mix(uPalB, uPalA, lit), cov, inP);
      backing = 0.28 * inP;
    } else {
      // Field: the whole window flows; the picture only tints it.
      float f = flow(cc / (cellH * 7.0), uTime * 1.6);
      v = f * 0.8 + inP * lum * 0.3;
      tint = mix(mix(uPalB, uPalA, f), mix(uPalA, cov, inP), inP * 0.6);
      backing = 0.1;
    }
    v = v * mix(0.5, 1.0, uRise) * (1.0 + 0.2 * uPulse + 0.15 * uLevel);
    v += near * 0.5 * (0.6 + 0.4 * sin(length(away) / cellH * 1.6 - uTime * 5.0));
    v += ring * 0.7;

    // The lyric banner: its own cells; the field around it is dimmed so the letters pop.
    vec2 sidx = cell - uStripCell.xy;
    float inStrip = step(0.0, sidx.x) * step(sidx.x, uStripCell.z - 1.0) * step(0.0, sidx.y) * step(sidx.y, uStripCell.w - 1.0);
    vec4 tm = texture2D(uText, (sidx + 0.5) / uStripCell.zw) * inStrip;
    float litCell = step(0.5, tm.r + tm.g) * uTextAmt;
    float quiet = inStrip * uTextAmt;
    v *= mix(1.0, 0.3, quiet);
    backing *= mix(1.0, 0.35, quiet);

    float index = floor(clamp(v, 0.0, 0.999) * RAMP);
    float g = glyphAlpha(index, cuv);

    // Colours: a normalised cover colour for the glyph and a faint tinted backing behind it.
    vec3 hue = tint / max(max(tint.r, max(tint.g, tint.b)), 0.2);
    vec3 glyphCol = mix(tint, hue, 0.55);
    vec3 paper = vec3(0.955, 0.945, 0.92);
    vec3 night = vec3(0.012, 0.014, 0.02) + uPalB * 0.03;
    vec3 darkCol = night + tint * backing * (0.35 + v) + glyphCol * (0.5 + 0.75 * v) * g;
    vec3 lightCol = mix(paper, tint, backing * 0.7 * (0.35 + v)) ;
    lightCol = mix(lightCol, glyphCol * 0.5, g * clamp(0.6 + v, 0.0, 1.0));
    vec3 col = mix(darkCol, lightCol, uDay);

    // The banner letters: dense, bright characters on a solid backing; accent on the word being sung.
    float flicker = hash21(cell + floor(uTime * 3.0));
    float sungCell = step(0.5, tm.r);
    float current = step(0.5, tm.b);
    float litIndex = RAMP - 1.0 - floor(flicker * 3.0);
    float unlitIndex = 9.0;
    float lg = glyphAlpha(mix(unlitIndex, litIndex, sungCell), cuv);
    vec3 letter = mix(uInk, uAccent, current);
    float strength = mix(0.5, 1.0, max(sungCell, current));
    vec3 darkLetter = letter * 0.22 + letter * lg * strength;
    darkLetter += uAccent * current * lg * 0.25 * (0.4 + uPulse);
    vec3 lightLetter = mix(mix(paper, letter, 0.25), letter * 0.4, lg * mix(0.8, 1.0, strength));
    col = mix(col, mix(darkLetter, lightLetter, uDay), litCell);

    float vig = smoothstep(1.4, 0.35, length((vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
    col *= mix(0.72, 1.0, vig);
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }`;
