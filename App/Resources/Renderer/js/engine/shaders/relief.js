import { COMMON, FULLSCREEN_VERTEX } from './common.js';

// Relief = wireframe + topographic lines. The cover's brightness is terrain. The plate is a displaced
// mesh drawn with the cover's exact colours; contour lines and a wire grid sit on that terrain. The
// whole window behind it carries contours of the same cover, so the map never ends at the plate.


// Voxel transition between songs: the plate breaks into square cells that rise as blocks in a wave from
// the centre; each swaps from the old cover to the new one at the top of its rise, then settles.
const MORPH = `
  uniform sampler2D uPrev;
  uniform float uMorph;
  uniform vec2 uCells;
  float cellHash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
  // x: voxel-ness 0..1, y: random height of the block, z: phase 0..1 (new cover from 0.5), w: unused
  vec4 morphCell(vec2 uv) {
    if (uMorph >= 1.0) return vec4(0.0, 0.0, 1.0, 0.0);
    vec2 cell = floor(uv * uCells);
    vec2 c = (cell + 0.5) / uCells;
    float d = length((c - 0.5) * vec2(uCells.x / uCells.y, 1.0)) * 0.9 + cellHash(cell) * 0.2;
    float p = clamp((uMorph * 1.5 - d) / 0.6, 0.0, 1.0);
    return vec4(sin(p * 3.14159), 0.35 + 0.65 * cellHash(cell + 7.0), p, 0.0);
  }
  vec2 cellCenter(vec2 uv) { return (floor(uv * uCells) + 0.5) / uCells; }
`;

export const RELIEF_VERTEX = `
  uniform sampler2D uCover;
  uniform float uLo, uHi, uDepth, uRise;
  varying vec2 vUv;
  varying vec3 vWorld;
  ${MORPH}
  float terrain(vec2 uv, float phase) {
    vec3 rgb = (uMorph < 1.0 && phase < 0.5) ? textureLod(uPrev, uv, 3.6).rgb : textureLod(uCover, uv, 3.6).rgb;
    float l = sqrt(max(dot(rgb, vec3(0.2126, 0.7152, 0.0722)), 0.0));
    return clamp((l - uLo) / (uHi - uLo), 0.0, 1.0);
  }
  void main() {
    vUv = uv;
    vec4 m = morphCell(uv);
    float t = mix(terrain(uv, m.z), terrain(cellCenter(uv), m.z), m.x);
    float z = (t + m.x * m.y * 0.9) * uDepth * uRise;
    vec4 world = modelMatrix * vec4(position + vec3(0.0, 0.0, z), 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

export const RELIEF_FRAGMENT = `
  uniform sampler2D uCover;
  uniform float uLo, uHi, uRise, uPulse, uBump, uDay, uVariant, uImgAspect, uTime;
  uniform vec2 uTexel;
  uniform mat3 uRot;
  uniform vec3 uLightPos, uCamPos, uAccent;
  varying vec2 vUv;
  varying vec3 vWorld;
  ${COMMON}
  ${MORPH}
  float gPhase;
  vec3 coverRgb(vec2 uv, float bias) {
    vec3 n = texture2D(uCover, uv, bias).rgb;
    if (uMorph >= 1.0) return n;
    return mix(texture2D(uPrev, uv, bias).rgb, n, step(0.5, gPhase));
  }
  float terrain(vec2 uv) {
    float l = sqrt(max(luma(coverRgb(uv, 1.2)), 0.0));
    return clamp((l - uLo) / (uHi - uLo), 0.0, 1.0);
  }
  // 1 on a contour line of x (a line every unit), antialiased to about a pixel.
  float contour(float x, float width) {
    float d = abs(fract(x + 0.5) - 0.5);
    float w = max(fwidth(x), 0.02);
    return 1.0 - smoothstep(0.0, w * width, d);
  }
  void main() {
    vec4 m = morphCell(vUv);
    gPhase = m.z;
    vec2 suv = mix(vUv, cellCenter(vUv), m.x);
    float h = terrain(suv);
    float hx = terrain(suv + vec2(uTexel.x, 0.0)) - terrain(suv - vec2(uTexel.x, 0.0));
    float hy = terrain(suv + vec2(0.0, uTexel.y)) - terrain(suv - vec2(0.0, uTexel.y));
    vec3 n = normalize(uRot * normalize(vec3(-hx * uBump * uRise, -hy * uBump * uRise, 1.0)));
    vec3 picture = coverRgb(suv, 0.0);

    vec3 L = normalize(uLightPos - vWorld);
    float diffuse = max(dot(n, L), 0.0);
    float shade = 0.72 + 0.4 * diffuse;

    float topo = contour(h * 16.0, 1.4);
    float index = contour(h * 16.0 / 5.0, 2.2);
    vec2 gp = vUv * vec2(72.0 * max(uImgAspect, 1.0), 72.0 / min(uImgAspect, 1.0));
    vec2 gd = abs(fract(gp - 0.5) - 0.5) / max(fwidth(gp), vec2(0.001));
    float wire = 1.0 - min(min(gd.x, gd.y), 1.0);

    bool showTopo = uVariant < 0.5 || uVariant > 1.5;
    bool showWire = uVariant > 0.5;
    // Wire-only keeps the picture quiet beneath bright lines; the others show it in full.
    float quiet = (uVariant > 0.5 && uVariant < 1.5) ? 0.2 : 0.95;

    vec3 darkBase = picture * quiet * shade;
    vec3 lightBase = mix(vec3(0.93, 0.9, 0.83), picture, quiet * 0.9 + 0.1) * (0.9 + 0.15 * diffuse);
    vec3 col = mix(darkBase, lightBase, uDay);
    vec3 lineDark = clamp(picture * 2.2 + 0.2, 0.0, 1.0);
    vec3 lineLight = picture * 0.28 + vec3(0.06, 0.04, 0.02);
    vec3 lineCol = mix(lineDark, lineLight, uDay);
    if (showTopo) col = mix(col, lineCol, clamp(topo * 0.55 + index * 0.45, 0.0, 1.0) * mix(0.8, 0.9, uDay));
    if (showWire) col = mix(col, lineCol, wire * (uVariant > 1.5 ? 0.45 : 0.9));

    float spec = pow(max(dot(reflect(-L, n), normalize(uCamPos - vWorld)), 0.0), 40.0);
    col += spec * 0.12 * (1.0 - uDay);
    // Voxel blocks: lit tops, dark seams between cells.
    vec2 cf = abs(fract(vUv * uCells) - 0.5) * 2.0;
    float seam = smoothstep(0.78, 0.96, max(cf.x, cf.y));
    col *= 1.0 + m.x * m.y * 0.35 - m.x * seam * 0.7;
    col = mix(col, lineCol, m.x * seam * 0.25);
    col *= 1.0 + 0.1 * uPulse;
    // A rounded, softly fading edge: no hard square outline around the moving plate.
    vec2 q = abs(vUv - 0.5) - vec2(0.5 - 0.1);
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
    float alpha = 1.0 - smoothstep(-0.03, 0.03, sd);
    gl_FragColor = vec4(col, alpha);
  }`;

export const BACKDROP_VERTEX = FULLSCREEN_VERTEX;

export const BACKDROP_FRAGMENT = `
  uniform sampler2D uCover;
  uniform vec2 uRes;
  uniform float uImgAspect, uTime, uDay, uPulse, uLo, uHi, uDpr;
  uniform vec3 uAccent;
  varying vec2 vUv;
  ${COMMON}
  void main() {
    vec2 uv = fillUv(vUv + vec2(uTime * 0.003, uTime * 0.0015), uRes, uImgAspect);
    float h = sqrt(max(luma(blurTap(uCover, uv, 0.05)), 0.0));
    h = clamp((h - uLo) / (uHi - uLo), 0.0, 1.0);
    float x = h * 14.0;
    float d = abs(fract(x + 0.5) - 0.5);
    float w = max(fwidth(x), 0.02);
    float line = 1.0 - smoothstep(0.0, w * 1.3, d);
    float xi = x / 5.0;
    float di = abs(fract(xi + 0.5) - 0.5);
    float index = 1.0 - smoothstep(0.0, max(fwidth(xi), 0.02) * 2.0, di);
    vec2 px = vUv * uRes;
    vec2 gd = abs(fract(px / (80.0 * uDpr)) - 0.5);
    float grid = smoothstep(0.49, 0.5, max(gd.x, gd.y));
    // Dark: survey blueprint. Light: paper map.
    vec3 night = vec3(0.016, 0.03, 0.06) + uAccent * 0.05 * h;
    night += mix(vec3(0.1, 0.45, 0.65), uAccent, 0.35) * (line * 0.16 + index * 0.24) + vec3(0.08, 0.3, 0.45) * grid * 0.12;
    vec3 day = vec3(0.935, 0.91, 0.85) - 0.03 * h;
    day = mix(day, vec3(0.42, 0.28, 0.17), (line * 0.3 + index * 0.34)) - grid * 0.03;
    vec3 col = mix(night, day, uDay);
    col *= 1.0 + 0.12 * uPulse * (1.0 - uDay);
    float vig = smoothstep(1.3, 0.3, length((vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
    col *= mix(0.7, 1.0, vig);
    gl_FragColor = vec4(col, 1.0);
  }`;


export const STRIP_VERTEX = FULLSCREEN_VERTEX;

// The survey strip: a title-block plate under the plate, carrying the ridge profile and spot heights.
export const STRIP_FRAGMENT = `
  uniform sampler2D uProfile;
  uniform vec2 uRes;
  uniform vec4 uText;
  uniform float uTextAmt, uDay, uDpr;
  varying vec2 vUv;
  void main() {
    vec2 px = vUv * uRes;
    vec2 t = (px - uText.xy) / uText.zw;
    if (t.x < 0.0 || t.x > 1.0 || t.y < 0.0 || t.y > 1.0 || uTextAmt < 0.002) discard;
    vec3 paper = mix(vec3(0.012, 0.03, 0.055), vec3(0.96, 0.93, 0.87), uDay);
    vec3 rule = mix(vec3(0.2, 0.55, 0.75), vec3(0.42, 0.28, 0.17), uDay);
    vec4 p = texture2D(uProfile, t);
    vec2 e = min(t, 1.0 - t) * uText.zw;
    float border = 1.0 - smoothstep(1.0 * uDpr, 2.2 * uDpr, min(e.x, e.y));
    vec3 col = mix(paper, pow(p.rgb, vec3(2.2)), p.a);
    col = mix(col, rule, border * 0.85);
    gl_FragColor = vec4(col, uTextAmt * 0.94);
  }`;
