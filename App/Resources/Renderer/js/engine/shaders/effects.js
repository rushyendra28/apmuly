// The cross-theme finishing pass (display colours): a flowing shader gradient that shows through dark areas
// (or tints light ones). It fades out around the rectangles themes mark as theirs (the exact cover, the lyric
// strip) instead of stopping at a hard edge, so a swaying or moving cover never sits in a visible box.

export const EFFECTS_FRAGMENT = `
  uniform sampler2D tDiffuse;
  uniform vec2 uRes;
  uniform float uTime, uLight, uGrad, uGradAvoidsB;
  uniform vec3 uC0, uC1, uC2;
  uniform vec4 uAvoidA, uAvoidB;
  varying vec2 vUv;

  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  // 0 on and inside the rectangle, rising smoothly to 1 at 'feather' pixels away from it.
  float clearance(vec2 px, vec4 r, float feather) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = abs(px - (r.xy + r.zw * 0.5)) - r.zw * 0.5;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    return smoothstep(0.0, feather, d);
  }

  // The flowing gradient: two layers of domain warping drift slowly through three colours.
  vec3 flowGradient(vec2 p, float t) {
    vec2 q = p + 0.35 * vec2(sin(p.y * 2.1 + t * 3.0), cos(p.x * 1.7 - t * 2.5));
    q += 0.25 * vec2(sin(q.y * 3.7 + t * 5.0), cos(q.x * 3.1 - t * 4.0));
    float a = 0.5 + 0.5 * sin(q.x * 2.4 + q.y * 1.7 + t * 4.0);
    float b = 0.5 + 0.5 * sin(q.y * 2.9 - q.x * 1.3 - t * 3.0);
    return mix(mix(uC0, uC1, a), uC2, b * 0.8);
  }

  void main() {
    vec3 scene = texture2D(tDiffuse, vUv).rgb;
    if (uGrad < 0.001) { gl_FragColor = vec4(scene, 1.0); return; }
    vec2 px = vUv * uRes;
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    float feather = uRes.y * 0.3;
    float keep = clearance(px, uAvoidA, feather);
    keep *= mix(1.0, clearance(px, uAvoidB, feather * 0.5), uGradAvoidsB);
    float lum = clamp(luma(scene), 0.0, 1.0);
    vec3 g = flowGradient(p * 1.3, uTime * 0.07);
    float dark = (1.0 - lum) * (1.0 - lum);
    vec3 lit = scene + g * (0.5 * dark) * uGrad * keep;
    vec3 tinted = scene * mix(vec3(1.0), mix(vec3(1.0), g * 1.1, 0.6), lum * lum * 0.75 * uGrad * keep);
    gl_FragColor = vec4(mix(lit, tinted, uLight), 1.0);
  }`;
