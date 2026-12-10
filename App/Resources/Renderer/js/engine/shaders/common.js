// GLSL shared by the cover themes (Press, Signal, Relief). Colours are linear; the output pass encodes sRGB.

export const FULLSCREEN_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }`;

export const COMMON = `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  vec2 rot(vec2 p, float a) {
    float s = sin(a);
    float c = cos(a);
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  }
  // 8x8 Bayer threshold (the same formula as core/dither.js).
  float m2(vec2 p) { return mod(2.0 * p.x + 3.0 * p.y, 4.0); }
  float bayer8(vec2 cell) {
    vec2 p = mod(floor(cell), 8.0);
    return (m2(mod(p, 2.0)) * 16.0 + m2(mod(floor(p / 2.0), 2.0)) * 4.0 + m2(mod(floor(p / 4.0), 2.0)) + 0.5) / 64.0;
  }
  // The cover's rectangle in window pixels: x, y (lower left), width, height. It is never cropped.
  vec4 panelRect(vec2 res, float imgAspect, float fill) {
    float s = min(res.x, res.y) * fill;
    vec2 size = imgAspect >= 1.0 ? vec2(s, s / imgAspect) : vec2(s * imgAspect, s);
    size = min(size, res * 0.94);
    return vec4(res * 0.5 - size * 0.5, size);
  }
  // How much of the picture shows at pixel p: 1 inside the cover's rectangle, fading to 0 across a soft,
  // rounded edge (so the cover has no hard square outline against the background).
  float coverMask(vec2 p, vec4 panel) {
    float soft = max(min(panel.z, panel.w) * 0.012, 3.0);
    float radius = min(panel.z, panel.w) * 0.035;
    vec2 q = abs(p - (panel.xy + panel.zw * 0.5)) - (panel.zw * 0.5 - vec2(radius));
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
    return 1.0 - smoothstep(-2.0 * soft, 0.0, d);
  }
  // Lets the cover fill the whole window (cropping only for background use).
  vec2 fillUv(vec2 uv, vec2 res, float imgAspect) {
    float wa = res.x / res.y;
    vec2 c = uv - 0.5;
    if (wa > imgAspect) c.y *= imgAspect / wa; else c.x *= wa / imgAspect;
    return c + 0.5;
  }
  // The cover softly blurred by reading a coarse mip level (no ghost copies).
  vec3 blurTap(sampler2D tex, vec2 uv, float spread) {
    return texture2D(tex, uv, 4.5 + spread * 25.0).rgb;
  }`;
