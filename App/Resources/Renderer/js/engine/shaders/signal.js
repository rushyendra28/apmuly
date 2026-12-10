import { COMMON, FULLSCREEN_VERTEX } from './common.js';

// Signal = CRT + infrared with a computer-vision layer. The whole window is one curved screen: the
// cover (infrared false colour or true colour) with detector boxes over it, scanlines, a phosphor mask,
// colour fringing and a tear on the beat. Dark is a phosphor monitor; light is a daylight panel.

export const SIGNAL_VERTEX = FULLSCREEN_VERTEX;

export const SIGNAL_FRAGMENT = `
  uniform sampler2D uCover, uOverlay, uTranscript;
  uniform vec2 uRes;
  uniform vec4 uPanel, uStrip;
  uniform float uTextAmt;
  uniform float uImgAspect, uTime, uPulse, uDay, uIr, uCrt, uRise, uCv, uDpr;
  uniform vec3 uAccent;
  varying vec2 vUv;
  ${COMMON}

  // Aerochrome-style false colour: near-infrared (bright foliage and skin) to red, red to green, green to blue.
  vec3 infrared(vec3 c) {
    float nir = clamp(0.12 * c.r + 0.76 * c.g + 0.12 * c.b, 0.0, 1.0);
    nir = pow(nir, 0.72) * 1.18;
    return clamp(vec3(nir, c.r * 0.92 + 0.04, c.g * 0.8 + c.b * 0.3), 0.0, 1.0);
  }
  vec3 tone(vec3 c) { return mix(c, infrared(c), uIr); }

  vec3 coverAt(vec2 uv, float fringe) {
    vec2 o = vec2(fringe, 0.0);
    return vec3(texture2D(uCover, uv + o).r, texture2D(uCover, uv).g, texture2D(uCover, uv - o).b);
  }

  vec3 backdrop(vec2 s, vec2 px) {
    vec3 col;
    {
      vec2 uvB = fillUv(s, uRes, uImgAspect);
      vec3 b = tone(blurTap(uCover, uvB, 0.03));
      vec3 night = b * 0.22 + 0.012;
      vec3 day = mix(vec3(0.86, 0.88, 0.86), b * 0.5 + 0.3, 0.32);
      col = mix(night, day, uDay);
      vec2 grid = abs(fract(px / (64.0 * uDpr)) - 0.5);
      float g = smoothstep(0.49, 0.5, max(grid.x, grid.y));
      col = mix(col, mix(vec3(0.1, 0.5, 0.45), vec3(0.2, 0.3, 0.55), uDay), g * 0.18);
    }
    return col;
  }

  vec3 scene(vec2 s) {
    vec2 px = s * uRes;
    vec2 puv = (px - uPanel.xy) / uPanel.zw;
    vec2 suv = (px - uStrip.xy) / uStrip.zw;
    bool onStrip = suv.x >= 0.0 && suv.x <= 1.0 && suv.y >= 0.0 && suv.y <= 1.0;
    bool inside = puv.x >= 0.0 && puv.x <= 1.0 && puv.y >= 0.0 && puv.y <= 1.0;
    vec3 col;
    vec3 pic = vec3(0.0);
    float cm = coverMask(px, uPanel);
    if (cm > 0.0) {
      float fringe = (0.0012 + 0.003 * uPulse) * uCrt;
      vec3 c = tone(coverAt(puv, fringe));
      // Edge trace, as a vision system draws it.
      vec2 t = vec2(1.0 / 640.0);
      float l0 = luma(texture2D(uCover, puv + vec2(t.x, 0.0)).rgb) - luma(texture2D(uCover, puv - vec2(t.x, 0.0)).rgb);
      float l1 = luma(texture2D(uCover, puv + vec2(0.0, t.y)).rgb) - luma(texture2D(uCover, puv - vec2(0.0, t.y)).rgb);
      float edge = smoothstep(0.05, 0.3, length(vec2(l0, l1)));
      c = mix(c, mix(vec3(0.05, 0.9, 0.75), vec3(0.05, 0.2, 0.6), uDay), edge * 0.55 * uCv);
      vec4 o = texture2D(uOverlay, puv);
      c = mix(c, pow(o.rgb, vec3(2.2)), o.a);
      // New covers scan in from the top, with a bright leading line.
      float reveal = rise(1.0 - puv.y);
      pic = mix(vec3(0.0), c, reveal);
      pic += vec3(0.4, 1.0, 0.85) * smoothstep(0.03, 0.0, abs((1.0 - puv.y) - uRise)) * (1.0 - step(0.999, uRise)) * 0.8;
    }
    if (onStrip && uTextAmt > 0.002) {
      // The transcript: a readout plate under the screen, with corner brackets.
      vec3 plate = mix(vec3(0.004, 0.022, 0.018), vec3(0.93, 0.95, 0.92), uDay);
      vec4 tr = texture2D(uTranscript, suv);
      vec3 bracket = mix(vec3(0.1, 0.8, 0.6), vec3(0.1, 0.2, 0.5), uDay);
      vec2 e = min(suv, 1.0 - suv) * uStrip.zw;
      float corner = step(min(e.x, e.y), 2.5 * uDpr) * step(max(e.x, e.y), 26.0 * uDpr);
      vec3 c = mix(plate, pow(tr.rgb, vec3(2.2)), tr.a);
      c = mix(c, bracket, corner * 0.9);
      col = mix(backdrop(s, px), c, uTextAmt);
    } else {
      col = backdrop(s, px);
    }
    return mix(col, pic, cm);
  }
  void main() {
    vec2 c = vUv * 2.0 - 1.0;
    float r2 = dot(c, c);
    vec2 s = mix(vUv, (c * (1.0 + 0.1 * r2)) * 0.5 + 0.5, uCrt);
    // Horizontal tear on the beat, and a slow rolling bar.
    float band = floor(s.y * 90.0 + floor(uTime * 9.0));
    s.x += (hash21(vec2(band, floor(uTime * 14.0))) - 0.5) * 0.006 * uPulse * uCrt;
    s.x += sin(s.y * 40.0 + uTime * 3.0) * 0.0006 * uCrt;
    vec3 col = scene(s);
    vec2 px = vUv * uRes;
    float period = 3.0 * uDpr;
    float scan = 0.5 + 0.5 * sin(px.y * 6.28318 / period);
    col *= mix(1.0, 0.78 + 0.22 * scan, uCrt * mix(1.0, 0.55, uDay));
    vec3 m = 0.5 + 0.5 * cos(px.x * 6.28318 / (3.0 * uDpr) + vec3(0.0, 2.094, 4.188));
    col *= mix(vec3(1.0), 0.8 + 0.4 * m * m, uCrt * mix(0.8, 0.35, uDay));
    col *= 1.0 + 0.035 * sin(uTime * 55.0) * uCrt;
    float roll = fract(uTime * 0.06);
    col += mix(0.025, 0.0, uDay) * smoothstep(0.12, 0.0, abs(s.y - roll)) * uCrt;
    float vig = smoothstep(1.35, 0.4, length(c * vec2(0.95, 1.0)));
    col *= mix(1.0, mix(0.55, 0.8, uDay) + 0.45 * vig, uCrt);
    col += (hash21(px + uTime * 60.0) - 0.5) * 0.03 * mix(1.0, 0.4, uDay);
    // Outside the curved glass: the bezel.
    vec2 outside = max(-s, s - 1.0);
    float out_ = max(outside.x, outside.y);
    vec3 bezel = mix(vec3(0.002), vec3(0.62, 0.62, 0.6), uDay);
    col = mix(col, bezel, uCrt * smoothstep(0.0, 0.004, out_));
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }`.replace('rise(1.0 - puv.y)', 'smoothstep(0.0, 0.05, uRise - (1.0 - puv.y))');
