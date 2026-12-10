// The cross-theme finishing pass (display colours): a flowing shader gradient that shows through dark
// areas (or tints light ones) and a few chrome liquid blobs, ray-marched in screen space. Both keep out of
// the rectangles themes mark as theirs (the exact cover, the lyric strip).

export const EFFECTS_FRAGMENT = `
  uniform sampler2D tDiffuse;
  uniform vec2 uRes;
  uniform float uTime, uPulse, uLevel, uLight, uGrad, uChrome;
  uniform vec3 uC0, uC1, uC2;
  uniform vec4 uAvoidA, uAvoidB;
  uniform float uGradAvoidsB;
  varying vec2 vUv;

  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  float inside(vec2 px, vec4 r, float margin) {
    if (r.z <= 0.0) return 0.0;
    vec2 d = max(r.xy - margin - px, px - (r.xy + r.zw + margin));
    return 1.0 - smoothstep(-margin, margin * 0.5 + 1.0, max(d.x, d.y));
  }

  // The flowing gradient: two layers of domain warping drift slowly through three colours.
  vec3 flowGradient(vec2 p, float t) {
    vec2 q = p + 0.35 * vec2(sin(p.y * 2.1 + t * 3.0), cos(p.x * 1.7 - t * 2.5));
    q += 0.25 * vec2(sin(q.y * 3.7 + t * 5.0), cos(q.x * 3.1 - t * 4.0));
    float a = 0.5 + 0.5 * sin(q.x * 2.4 + q.y * 1.7 + t * 4.0);
    float b = 0.5 + 0.5 * sin(q.y * 2.9 - q.x * 1.3 - t * 3.0);
    return mix(mix(uC0, uC1, a), uC2, b * 0.8);
  }

  // A small studio for the chrome to reflect: a graded sky, a bright horizon strip and two soft boxes.
  vec3 studio(vec3 r) {
    float h = r.y * 0.5 + 0.5;
    // Mostly silver, with a trace of the cover's colour in the reflections.
    vec3 floorTone = vec3(0.03, 0.035, 0.045) + uC2 * 0.18;
    vec3 top = mix(vec3(0.92, 0.94, 0.98), mix(uC0, uC1, 0.5), 0.3);
    vec3 sky = mix(floorTone, top, smoothstep(0.32, 0.72, h));
    float strip = smoothstep(0.05, 0.0, abs(r.y + 0.04)) * 1.5 + smoothstep(0.03, 0.0, abs(r.y + 0.32)) * 0.5 * mix(uC0, vec3(1.0), 0.5).r;
    float boxA = pow(max(dot(r, normalize(vec3(-0.5, 0.75, 0.45))), 0.0), 22.0) * 2.6;
    float boxB = pow(max(dot(r, normalize(vec3(0.75, 0.2, 0.55))), 0.0), 40.0) * 1.6;
    return sky + strip + boxA * vec3(1.0, 0.97, 0.92) + boxB * mix(uC1, vec3(1.0), 0.5);
  }

  vec3 blobCentre(int i, float aspect, float t) {
    float f = float(i);
    vec2 base = i == 0 ? vec2(-0.46, 0.30) : i == 1 ? vec2(0.45, -0.30) : i == 2 ? vec2(0.41, 0.34) : vec2(-0.41, -0.34);
    vec2 drift = 0.05 * vec2(sin(t * (0.5 + f * 0.13) + f * 2.0), cos(t * (0.4 + f * 0.17) + f));
    return vec3(base.x * aspect + drift.x, base.y + drift.y, 0.07 * sin(t * 0.6 + f * 1.7));
  }
  float blobRadius(int i) { return i == 0 ? 0.085 : i == 1 ? 0.11 : i == 2 ? 0.06 : 0.075; }

  float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
  }
  float mapBlobs(vec3 p, float aspect, float t, float swell) {
    float d = 1e3;
    for (int i = 0; i < 4; i++) {
      d = smin(d, length(p - blobCentre(i, aspect, t)) - blobRadius(i) * swell, 0.07);
    }
    return d;
  }

  void main() {
    vec3 scene = texture2D(tDiffuse, vUv).rgb;
    vec2 px = vUv * uRes;
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    float keepA = 1.0 - inside(px, uAvoidA, 6.0);
    float keep = keepA * (1.0 - inside(px, uAvoidB, 6.0));
    float keepGrad = keepA * (1.0 - uGradAvoidsB * inside(px, uAvoidB, 6.0));
    float lum = clamp(luma(scene), 0.0, 1.0);
    vec3 col = scene;

    if (uGrad > 0.001) {
      vec3 g = flowGradient(p * 1.3, uTime * 0.07);
      float dark = (1.0 - lum) * (1.0 - lum);
      vec3 lit = scene + g * (0.5 * dark) * uGrad * keepGrad;
      vec3 tinted = scene * mix(vec3(1.0), mix(vec3(1.0), g * 1.1, 0.6), lum * lum * 0.75 * uGrad * keepGrad);
      col = mix(lit, tinted, uLight);
    }

    if (uChrome > 0.001) {
      float t = uTime;
      float swell = 1.0 + 0.16 * uPulse + 0.06 * uLevel;
      float reach = 0.34;
      float near = 1e3;
      for (int i = 0; i < 4; i++) near = min(near, length(p - blobCentre(i, aspect, t).xy) - blobRadius(i) * swell * 1.4);
      if (near < 0.03) {
        vec3 ro = vec3(p, -1.0);
        vec3 rd = vec3(0.0, 0.0, 1.0);
        float dist = 0.0;
        float closest = 1e3;
        bool hit = false;
        for (int s = 0; s < 28; s++) {
          float d = mapBlobs(ro + rd * dist, aspect, t, swell);
          closest = min(closest, d);
          if (d < 0.0015) { hit = true; break; }
          dist += d;
          if (dist > 2.0) break;
        }
        float coverage = hit ? 1.0 : smoothstep(0.004, 0.0, closest);
        if (coverage > 0.0) {
          vec3 pos = ro + rd * dist;
          vec2 e = vec2(0.002, 0.0);
          vec3 n = normalize(vec3(
            mapBlobs(pos + e.xyy, aspect, t, swell) - mapBlobs(pos - e.xyy, aspect, t, swell),
            mapBlobs(pos + e.yxy, aspect, t, swell) - mapBlobs(pos - e.yxy, aspect, t, swell),
            mapBlobs(pos + e.yyx, aspect, t, swell) - mapBlobs(pos - e.yyx, aspect, t, swell)));
          vec3 refl = reflect(rd, n);
          float fres = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
          vec3 chrome = studio(refl) * 0.95 + fres * mix(uC0, vec3(1.0), 0.55) * 0.4;
          // The blobs sit behind the words: bright type (dark mode) or dark type (light mode) stays in front.
          float behind = mix(1.0 - smoothstep(0.32, 0.6, lum), smoothstep(0.42, 0.7, lum), uLight);
          col = mix(col, chrome, coverage * uChrome * keep * behind);
        }
      }
    }
    gl_FragColor = vec4(col, 1.0);
  }`;
