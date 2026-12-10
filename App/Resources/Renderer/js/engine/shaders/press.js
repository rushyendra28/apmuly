import { COMMON, FULLSCREEN_VERTEX } from './common.js';

// Press = risograph + dithering. The cover is separated once into ink coverage (this pass), then the
// scene prints it as dots (riso), ordered-dither pixels (dither) or dots broken up by dither (both).

export const SEPARATE_FRAGMENT = `
  uniform sampler2D uCover;
  uniform vec3 uInk1, uInk2;
  uniform vec3 uPaper;
  uniform float uDark;
  varying vec2 vUv;
  ${COMMON}
  vec3 luminous(vec3 c) { return c / max(max(c.r, c.g), max(c.b, 0.001)); }
  vec3 model(vec2 ab, vec3 i1, vec3 i2) {
    // Light: inks absorb light on cream paper. Dark: inks glow on black stock.
    vec3 lightM = (1.0 - ab.x * (1.0 - i1)) * (1.0 - ab.y * (1.0 - i2));
    vec3 darkM = ab.x * i1 + ab.y * i2;
    return mix(lightM, darkM, uDark);
  }
  void main() {
    vec3 target = texture2D(uCover, vUv).rgb;
    float L = luma(target);
    vec3 i1 = mix(uInk1, luminous(uInk1), uDark);
    vec3 i2 = mix(uInk2, luminous(uInk2), uDark);
    // A third plate: black ink for shadows (light stock) or white ink for highlights (dark stock).
    float shadow = pow(clamp((0.07 - L) / 0.07, 0.0, 1.0), 1.2);
    float highlight = pow(clamp((L - 0.45) / 0.55, 0.0, 1.0), 1.2);
    float third = mix(shadow, highlight, uDark);
    vec3 want = mix(clamp(target / (uPaper * (1.0 - shadow * 0.95)), 0.0, 1.0), max(target - highlight * vec3(0.9), 0.0), uDark);
    vec2 best = vec2(0.0);
    float bestE = 1e9;
    vec2 center = vec2(0.5);
    float span = 0.5;
    for (int stage = 0; stage < 3; stage++) {
      for (int iy = 0; iy < 5; iy++) {
        for (int ix = 0; ix < 5; ix++) {
          vec2 ab = clamp(center + (vec2(float(ix), float(iy)) - 2.0) * span * 0.5, 0.0, 1.0);
          vec3 d = sqrt(max(model(ab, i1, i2), 0.0)) - sqrt(max(want, 0.0));
          float e = dot(d, d);
          if (e < bestE) { bestE = e; best = ab; }
        }
      }
      center = best;
      span *= 0.4;
    }
    gl_FragColor = vec4(best, third, 1.0);
  }`;

export const PRESS_VERTEX = FULLSCREEN_VERTEX;

export const PRESS_FRAGMENT = `
  uniform sampler2D uSepL, uSepD, uPoster, uCover;
  uniform vec2 uRes;
  uniform vec4 uPanel, uText;
  uniform float uImgAspect, uTime, uPulse, uTextAmt, uRise, uDark, uVariant, uDpr;
  uniform vec3 uInk1, uInk2, uPaperL, uPaperD;
  varying vec2 vUv;
  ${COMMON}
  vec3 luminous(vec3 c) { return c / max(max(c.r, c.g), max(c.b, 0.001)); }
  vec3 sep(vec2 uv) {
    uv = clamp(uv, 0.0, 1.0);
    return mix(texture2D(uSepL, uv).rgb, texture2D(uSepD, uv).rgb, uDark);
  }
  // One ink plate at pixel p: dots on a rotated screen, ordered-dither pixels, or both.
  float plate(vec2 p, vec2 origin, vec2 size, float which, float angle, float cell, vec2 jitter, float strength) {
    vec2 q = p - jitter;
    float c;
    float mask;
    if (uVariant > 0.5 && uVariant < 1.5) {
      float px = max(2.0, cell * 0.45);
      vec2 block = floor(q / px);
      vec3 v = sep(((block + 0.5) * px - origin) / size);
      c = which < 0.5 ? v.x : (which < 1.5 ? v.y : v.z);
      mask = step(bayer8(block + which * vec2(3.0, 5.0)), c);
    } else {
      vec2 g = rot(q, angle) / cell;
      vec2 id = floor(g);
      vec2 f = fract(g) - 0.5;
      vec2 center = rot((id + 0.5) * cell, -angle);
      vec3 v = sep((center - origin) / size);
      c = which < 0.5 ? v.x : (which < 1.5 ? v.y : v.z);
      if (uVariant > 1.5) c = clamp(c + (bayer8(id + which * 3.0) - 0.5) * 0.55, 0.0, 1.0);
      float r = sqrt(c) * 0.74;
      float aa = 0.9 / cell;
      mask = 1.0 - smoothstep(r - aa, r + aa, length(f));
      mask *= step(0.002, c);
    }
    float grain = 0.86 + 0.14 * hash21(floor(p * 0.9) + which * 17.0);
    return mask * grain * strength;
  }
  vec3 print(vec2 p, vec2 origin, vec2 size, vec2 jitter, vec3 paper) {
    float cell = max(3.0 * uDpr, size.x / 96.0);
    float A = plate(p, origin, size, 0.0, 0.2618, cell, vec2(0.0), 1.0) * uRise;
    float B = plate(p, origin, size, 1.0, 1.309, cell, jitter, 1.0) * uRise;
    float K = plate(p, origin, size, 2.0, 0.7854, cell * 0.8, jitter * 0.5, 1.0) * uRise;
    vec3 i1 = mix(uInk1, luminous(uInk1), uDark);
    vec3 i2 = mix(uInk2, luminous(uInk2), uDark);
    vec3 lightCol = paper * (1.0 - A * 0.93 * (1.0 - i1)) * (1.0 - B * 0.93 * (1.0 - i2)) * (1.0 - K * 0.95 * (1.0 - vec3(0.05, 0.05, 0.07)));
    vec3 darkCol = paper + A * 0.95 * i1 + B * 0.95 * i2 + K * vec3(0.9);
    return mix(lightCol, darkCol, uDark);
  }
  void main() {
    vec2 res = uRes;
    vec2 p = vUv * res;
    vec3 paper = mix(uPaperL, uPaperD, uDark);
    vec3 i1 = mix(uInk1, luminous(uInk1), uDark);
    vec3 i2 = mix(uInk2, luminous(uInk2), uDark);
    vec2 jitter = vec2(sin(uTime * 0.9), cos(uTime * 0.7)) * (0.7 + uPulse * 4.5) * uDpr + vec2(1.2, -0.8) * uDpr;
    vec2 puv = (p - uPanel.xy) / uPanel.zw;
    vec2 tuv = (p - uText.xy) / uText.zw;
    bool inside = puv.x >= 0.0 && puv.x <= 1.0 && puv.y >= 0.0 && puv.y <= 1.0;
    bool onText = tuv.x >= 0.0 && tuv.x <= 1.0 && tuv.y >= 0.0 && tuv.y <= 1.0;
    vec3 col;
    float cmask = coverMask(p, uPanel);
    {
      // Beyond the print: the same plates, blown up and faint, so the page is never empty.
      vec2 uvB = fillUv(vUv + vec2(uTime * 0.004, 0.0), res, uImgAspect);
      float cell = 22.0 * uDpr;
      vec3 v = vec3(0.0);
      for (int i = 0; i < 4; i++) v += sep(uvB + vec2(cos(float(i) * 1.57), sin(float(i) * 1.57)) * 0.025);
      v /= 4.0;
      float dotA = 1.0 - smoothstep(sqrt(v.x) * 0.6 - 0.08, sqrt(v.x) * 0.6 + 0.08, length(fract(rot(p, 0.2618) / cell) - 0.5));
      float dotB = 1.0 - smoothstep(sqrt(v.y) * 0.6 - 0.08, sqrt(v.y) * 0.6 + 0.08, length(fract(rot(p, 1.309) / cell) - 0.5));
      // Quieter where the lyrics are set.
      float fade = 0.2 * (1.0 - 0.9 * (onText ? uTextAmt : 0.0));
      vec3 lightCol = paper * (1.0 - dotA * fade * (1.0 - i1)) * (1.0 - dotB * fade * (1.0 - i2));
      vec3 darkCol = paper + dotA * fade * 0.5 * i1 + dotB * fade * 0.5 * i2;
      col = mix(lightCol, darkCol, uDark);
      vec2 d2 = max(abs(p - (uPanel.xy + uPanel.zw * 0.5)) - uPanel.zw * 0.5, 0.0);
      float d = length(d2) / (min(res.x, res.y) * 0.035);
      col *= mix(1.0 - 0.3 * exp(-d), 1.0, uDark);
      col += mix(0.0, 0.07, uDark) * i1 * exp(-d * 0.6);
    }
    if (cmask > 0.0) col = mix(col, print(p, uPanel.xy, uPanel.zw, jitter, paper), cmask);
    // The lyrics: a riso poster on the paper, beside the print. Ink two lands a little off register.
    if (onText && uTextAmt > 0.002) {
      vec3 m = texture2D(uPoster, tuv).rgb;
      float off = texture2D(uPoster, tuv - jitter / uText.zw).g;
      float A = m.r * uTextAmt * (0.9 + 0.1 * hash21(floor(p * 0.9)));
      float B = off * uTextAmt * (0.9 + 0.1 * hash21(floor(p * 0.9) + 9.0));
      float ghost = m.b * uTextAmt;
      vec3 lightCol = col * (1.0 - A * 0.95 * (1.0 - i1)) * (1.0 - B * 0.95 * (1.0 - i2)) * (1.0 - ghost * 0.5 * (1.0 - i1));
      vec3 darkCol = col + A * i1 + B * i2 + ghost * i1 * 0.4;
      col = mix(lightCol, darkCol, uDark);
    }
    col *= 0.965 + 0.07 * hash21(floor(p * 0.6));
    float vig = smoothstep(1.25, 0.3, length((vUv - 0.5) * vec2(res.x / res.y, 1.0)));
    col *= mix(0.9, 1.0, vig);
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }`;
