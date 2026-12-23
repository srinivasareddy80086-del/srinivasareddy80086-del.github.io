// Procedural shaders for the star system. All colors are linear; the effect
// composer applies ACES tone mapping and the sRGB conversion at the end.
import * as THREE from 'three'

export const NOISE = /* glsl */ `
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p, int oct) {
  float a = 0.5, s = 0.0, n = 0.0;
  for (int i = 0; i < 7; i++) {
    if (i >= oct) break;
    s += a * vnoise(p);
    n += a;
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s / n;
}
// Crater field: returns a height offset (negative bowls, raised rims).
float craters(vec3 p, float density) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float h = 0.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 r = hash33(i + o);
    if (r.z > density) continue;
    float rad = 0.18 + 0.32 * r.y;
    float d = length(o + r * 0.8 + 0.1 - f) / rad;
    if (d < 1.4) {
      float bowl = d < 1.0 ? (d * d - 1.0) : 0.0;
      float rim = exp(-pow((d - 1.0) * 5.0, 2.0)) * 0.35;
      h += (bowl + rim) * (0.5 + 0.5 * r.x);
    }
  }
  return h;
}
// Bump mapping from screen-space derivatives (Mikkelsen), world-unit heights.
vec3 bumpNormal(vec3 pos, vec3 n, float h) {
  vec3 sx = dFdx(pos);
  vec3 sy = dFdy(pos);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec2 dh = vec2(dFdx(h), dFdy(h));
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
  return normalize(abs(det) * n - grad);
}
`

const SURFACE_VERT = /* glsl */ `
varying vec3 vObj;
varying vec3 vWP;
varying vec3 vWN;
void main() {
  vObj = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  vWN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export interface PlanetLook {
  low: string
  mid: string
  high: string
  /** 0 = no ocean, otherwise sea level on the 0..1 noise */
  ocean?: number
  oceanColor?: string
  clouds?: number
  atmo?: string
  atmoAmount?: number
  craters?: number
  cityLights?: number
  bump?: number
  seed?: number
  scale?: number
}

const lin = (hex: string) => new THREE.Color(hex) // THREE.Color converts sRGB hex to linear by default

export function planetMaterial(look: PlanetLook, sun: THREE.Vector3, radius: number, detail = 6) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: sun },
      uTime: { value: 0 },
      uRadius: { value: radius },
      uLow: { value: lin(look.low) },
      uMid: { value: lin(look.mid) },
      uHigh: { value: lin(look.high) },
      uOcean: { value: look.ocean ?? 0 },
      uOceanCol: { value: lin(look.oceanColor ?? '#0e2c4a') },
      uCloud: { value: look.clouds ?? 0 },
      uAtmo: { value: lin(look.atmo ?? '#6a9fd8') },
      uAtmoAmt: { value: look.atmoAmount ?? 0 },
      uCrater: { value: look.craters ?? 0 },
      uCity: { value: look.cityLights ?? 0 },
      uBump: { value: look.bump ?? 0.02 },
      uSeed: { value: look.seed ?? 0 },
      uScale: { value: look.scale ?? 2.2 },
    },
    defines: { OCT: detail },
    vertexShader: SURFACE_VERT,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform vec3 uSun, uLow, uMid, uHigh, uOceanCol, uAtmo;
      uniform float uTime, uRadius, uOcean, uCloud, uAtmoAmt, uCrater, uCity, uBump, uSeed, uScale;
      varying vec3 vObj; varying vec3 vWP; varying vec3 vWN;
      void main() {
        vec3 p = normalize(vObj) + vec3(uSeed);
        float n = fbm(p * uScale, OCT);
        float cr = 0.0;
        if (uCrater > 0.0) cr = craters(p * 4.0, uCrater) + 0.5 * craters(p * 10.0 + 3.0, uCrater);
        float fine = fbm(p * 18.0, 3);
        float land = uOcean > 0.0 ? smoothstep(uOcean - 0.008, uOcean + 0.008, n) : 1.0;

        vec3 terrain = mix(uLow, uMid, smoothstep(0.3, 0.58, n));
        terrain = mix(terrain, uHigh, smoothstep(0.6, 0.78, n + fine * 0.08));
        terrain *= 0.82 + 0.36 * fine;
        terrain *= 1.0 + cr * 0.18;
        float depth = uOcean > 0.0 ? clamp((uOcean - n) * 6.0, 0.0, 1.0) : 0.0;
        vec3 sea = uOceanCol * mix(1.25, 0.6, depth);
        vec3 albedo = mix(sea, terrain, land);

        vec3 N = normalize(vWN);
        float h = (n * 0.6 + cr * 0.25 + fine * 0.08) * land * uRadius * uBump;
        vec3 Nb = bumpNormal(vWP, N, h);
        vec3 L = normalize(uSun - vWP);
        vec3 V = normalize(cameraPosition - vWP);
        float ndlG = dot(N, L);
        float ndl = max(dot(Nb, L), 0.0) * smoothstep(-0.08, 0.12, ndlG);
        vec3 col = albedo * ndl * 1.4;

        if (uOcean > 0.0) {
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 120.0) * (1.0 - land);
          col += vec3(1.0, 0.9, 0.75) * spec * 1.2 * smoothstep(0.0, 0.15, ndlG);
        }
        if (uCloud > 0.0) {
          vec3 q = p * 2.6 + vec3(uTime * 0.009, 0.0, uTime * 0.005);
          float c = fbm(q + fbm(q * 1.9, 3) * 0.9, 5);
          c = smoothstep(0.52, 0.78, c) * uCloud;
          col = mix(col, vec3(0.92, 0.94, 0.97) * max(ndlG, 0.0) * 1.3, c);
          land *= 1.0 - c;
        }
        if (uCity > 0.0) {
          float night = smoothstep(0.02, -0.18, ndlG);
          float settled = smoothstep(0.42, 0.55, n) * (1.0 - smoothstep(0.7, 0.8, n));
          float grid = pow(vnoise(p * 140.0), 8.0) * 6.0 + pow(vnoise(p * 45.0), 5.0) * 1.5;
          float flicker = 0.85 + 0.15 * sin(uTime * 0.7 + hash13(floor(p * 140.0)) * 30.0);
          col += vec3(1.0, 0.62, 0.28) * grid * settled * night * land * uCity * flicker;
        }
        float ndv = max(dot(N, V), 0.0);
        float fres = pow(1.0 - ndv, 3.0);
        col += uAtmo * fres * smoothstep(-0.25, 0.45, ndlG) * uAtmoAmt;
        col += albedo * 0.004;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

/** Thin atmosphere shell drawn just outside the surface. */
export function atmosphereMaterial(color: string, sun: THREE.Vector3, intensity = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sun }, uColor: { value: lin(color) }, uI: { value: intensity } },
    vertexShader: SURFACE_VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uColor; uniform float uI;
      varying vec3 vObj; varying vec3 vWP; varying vec3 vWN;
      void main() {
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        vec3 L = normalize(uSun - vWP);
        float ndv = max(dot(N, V), 0.0);
        float prof = smoothstep(0.0, 0.28, ndv) * pow(1.0 - ndv, 4.0);
        float day = smoothstep(-0.35, 0.5, dot(N, L));
        gl_FragColor = vec4(uColor * prof * day * uI * 2.2, 1.0);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
}

/** Ring density/color strip shared by the ring and the planet's ring-shadow lookup. */
export function makeRingTexture() {
  const W = 512
  const data = new Uint8Array(W * 4)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const grain: number[] = []
  for (let i = 0; i < W; i++) grain.push(rnd())
  for (let i = 0; i < W; i++) {
    const u = i / (W - 1)
    let d = 0.55 + 0.25 * Math.sin(u * 40) * Math.sin(u * 13 + 1) + (grain[i] - 0.5) * 0.35
    d *= 0.78 + 0.22 * Math.sin(u * 55 + grain[(i * 7) % W]) * Math.sin(u * 23)
    if (u < 0.18) d *= 0.25 // faint inner ring
    const gap = Math.abs(u - 0.64)
    if (gap < 0.035) d *= 0.04 + gap * 4 // main gap
    if (Math.abs(u - 0.86) < 0.008) d *= 0.2
    d *= Math.min(1, u / 0.04) * Math.min(1, (1 - u) / 0.05)
    d = Math.max(0, Math.min(0.92, d))
    const t = 0.5 + 0.5 * Math.sin(u * 9 + 1.3)
    const r = 0.42 + 0.2 * t + (grain[i] - 0.5) * 0.06
    const g = 0.36 + 0.17 * t
    const b = 0.28 + 0.13 * t
    data.set([r * 255, g * 255, b * 255, d * 255], i * 4)
  }
  const tex = new THREE.DataTexture(data, W, 1, THREE.RGBAFormat)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

export function gasGiantMaterial(sun: THREE.Vector3, center: THREE.Vector3, radius: number, ringN: THREE.Vector3, ringIn: number, ringOut: number, ringTex: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: sun },
      uCenter: { value: center },
      uRadius: { value: radius },
      uRingN: { value: ringN },
      uRingIn: { value: ringIn },
      uRingOut: { value: ringOut },
      uRing: { value: ringTex },
      uTime: { value: 0 },
      uC1: { value: lin('#cdb894') },
      uC2: { value: lin('#a8805a') },
      uC3: { value: lin('#e6dccb') },
      uC4: { value: lin('#7d8790') },
      uStorm: { value: lin('#9a5a3a') },
    },
    vertexShader: SURFACE_VERT,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform vec3 uSun, uCenter, uRingN, uC1, uC2, uC3, uC4, uStorm;
      uniform float uRadius, uRingIn, uRingOut, uTime;
      uniform sampler2D uRing;
      varying vec3 vObj; varying vec3 vWP; varying vec3 vWN;
      void main() {
        vec3 p = normalize(vObj);
        float lat = p.y;
        float cl = sqrt(max(1.0 - lat * lat, 0.0));
        float lon = atan(p.z, p.x) + uTime * (0.011 + 0.008 * sin(lat * 11.0));
        vec3 q = vec3(cos(lon) * cl, lat, sin(lon) * cl);
        float w = fbm(vec3(q.x * 2.5, q.y * 16.0, q.z * 2.5), 5);
        float w2 = fbm(q * 7.0 + w * 1.5, 4);
        float b = lat * 7.0 + (w - 0.5) * 0.8 + (w2 - 0.5) * 0.3;
        float bands = 0.5 + 0.5 * sin(b * 3.2);
        float bands2 = 0.5 + 0.5 * sin(b * 7.7 + 1.3);
        vec3 col = mix(uC1, uC2, bands);
        col = mix(col, uC3, bands2 * 0.4);
        col = mix(col, uC4, smoothstep(0.7, 0.98, abs(lat)) * 0.75);
        // a long-lived storm
        vec2 sp = vec2(atan(q.z, q.x) - 1.2, (lat + 0.32) * 3.2);
        float storm = smoothstep(0.32, 0.0, length(sp * vec2(1.0, 1.9)) + (w2 - 0.5) * 0.12);
        col = mix(col, uStorm, storm * 0.7);
        col *= 0.88 + 0.24 * w2;

        vec3 N = normalize(vWN);
        vec3 L = normalize(uSun - vWP);
        vec3 V = normalize(cameraPosition - vWP);
        float ndl = dot(N, L);
        float diff = pow(max(ndl, 0.0), 0.85) * smoothstep(-0.1, 0.15, ndl);

        // ring shadow
        float shadow = 1.0;
        vec3 P = vWP - uCenter;
        float ln = dot(L, uRingN);
        if (abs(ln) > 1e-3) {
          float t = -dot(P, uRingN) / ln;
          if (t > 0.0) {
            float r = length(P + L * t);
            float u = (r - uRingIn) / (uRingOut - uRingIn);
            if (u > 0.0 && u < 1.0) shadow = 1.0 - texture2D(uRing, vec2(u, 0.5)).a * 0.85;
          }
        }
        float ndv = max(dot(N, V), 0.0);
        float limb = mix(0.55, 1.0, pow(ndv, 0.35));
        vec3 c = col * diff * shadow * limb * 1.35;
        c += vec3(0.55, 0.6, 0.68) * pow(1.0 - ndv, 4.0) * smoothstep(-0.2, 0.4, ndl) * 0.25;
        c += col * 0.003;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
}

export function ringMaterial(sun: THREE.Vector3, center: THREE.Vector3, radius: number, ringN: THREE.Vector3, ringIn: number, ringOut: number, ringTex: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: sun },
      uCenter: { value: center },
      uRadius: { value: radius },
      uRingN: { value: ringN },
      uIn: { value: ringIn },
      uOut: { value: ringOut },
      uRing: { value: ringTex },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocal; varying vec3 vWP;
      void main() {
        vLocal = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uCenter, uRingN; uniform float uRadius, uIn, uOut; uniform sampler2D uRing;
      varying vec3 vLocal; varying vec3 vWP;
      void main() {
        float r = length(vLocal.xy);
        float u = (r - uIn) / (uOut - uIn);
        if (u < 0.0 || u > 1.0) discard;
        vec4 t = texture2D(uRing, vec2(u, 0.5));
        vec3 P = vWP - uCenter;
        vec3 L = normalize(uSun - vWP);
        vec3 V = normalize(cameraPosition - vWP);
        float b = dot(P, L);
        float dAxis = sqrt(max(dot(P, P) - b * b, 0.0));
        float sh = b < 0.0 ? smoothstep(uRadius * 0.97, uRadius * 1.03, dAxis) : 1.0;
        float sameSide = sign(dot(L, uRingN)) * sign(dot(V, uRingN));
        float face = sameSide > 0.0 ? 1.0 : 0.4;
        float lit = 0.35 + 0.65 * abs(dot(L, uRingN));
        vec3 c = t.rgb * sh * face * lit * 1.15 + t.rgb * 0.004;
        gl_FragColor = vec4(c * t.a, t.a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  })
}

export function sunMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: SURFACE_VERT,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform float uTime;
      varying vec3 vObj; varying vec3 vWP; varying vec3 vWN;
      void main() {
        vec3 p = normalize(vObj);
        float g = fbm(p * 9.0 + vec3(uTime * 0.03, uTime * 0.02, 0.0), 4);
        float g2 = fbm(p * 26.0 - vec3(0.0, uTime * 0.05, 0.0), 3);
        vec3 V = normalize(cameraPosition - vWP);
        float limb = pow(max(dot(normalize(vWN), V), 0.0), 0.5);
        vec3 c = mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.82, 0.58), limb);
        c *= 0.75 + 0.9 * g + 0.35 * g2;
        gl_FragColor = vec4(c * mix(0.6, 1.0, limb), 1.0);
      }
    `,
  })
}

export function skyMaterial(octaves: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    defines: { OCT: octaves },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform float uTime;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float n1 = fbm(d * 1.8 + vec3(uTime * 0.0015, 0.0, 0.0), OCT);
        float n2 = fbm(d * 3.4 + vec3(5.2, 1.3, 2.0) - vec3(0.0, uTime * 0.001, 0.0), OCT);
        float n3 = fbm(d * 7.0 + n2, 3);
        float mask = smoothstep(0.56, 0.84, n1);
        vec3 col = vec3(0.0021, 0.0030, 0.0062);
        col += vec3(0.008, 0.018, 0.048) * mask * (0.5 + n3);
        col += vec3(0.004, 0.040, 0.045) * mask * smoothstep(0.45, 0.8, n2) * 1.2;
        col += vec3(0.050, 0.020, 0.008) * smoothstep(0.58, 0.85, n2) * smoothstep(0.42, 0.7, n1) * (0.5 + n3);
        // faint galactic band
        vec3 bandN = normalize(vec3(0.25, 1.0, 0.35));
        float band = exp(-pow(dot(d, bandN) / 0.16, 2.0)) * (0.35 + 0.65 * fbm(d * 5.0, 4));
        col += vec3(0.012, 0.015, 0.022) * band;
        // dust lanes darken the band
        col *= 1.0 - 0.6 * band * smoothstep(0.55, 0.75, fbm(d * 9.0 + 2.0, 3));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  })
}

/** Soft radial sprite texture for light sources (sun glow, engine glow). */
export function glowTexture() {
  const s = 128
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.15, 'rgba(255,255,255,0.45)')
  grd.addColorStop(0.4, 'rgba(255,255,255,0.1)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, s, s)
  const t = new THREE.CanvasTexture(c)
  return t
}

/** The chip moon: silicon, copper traces with moving current, and vias. Only the current glows. */
export function chipMaterial(sun: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sun }, uTime: { value: 0 } },
    vertexShader: SURFACE_VERT,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform vec3 uSun; uniform float uTime;
      varying vec3 vObj; varying vec3 vWP; varying vec3 vWN;
      // trace mask for one grid level: returns (trace, via, pulse)
      vec3 traces(vec2 uv, float seed) {
        vec2 c = floor(uv);
        vec2 f = fract(uv);
        float h = hash13(vec3(c, seed));
        float h2 = hash13(vec3(c + 17.0, seed));
        float w = 0.07;
        float horiz = h > 0.45 ? 1.0 - smoothstep(w, w + 0.03, abs(f.y - 0.5)) : 0.0;
        float vert = h2 > 0.55 ? 1.0 - smoothstep(w, w + 0.03, abs(f.x - 0.5)) : 0.0;
        if (h > 0.8) horiz *= step(0.5, f.x);
        if (h2 > 0.85) vert *= step(f.y, 0.5);
        float t = max(horiz, vert);
        float via = (h * h2 > 0.3) ? 1.0 - smoothstep(0.12, 0.16, length(f - 0.5)) : 0.0;
        float along = horiz > vert ? uv.x : uv.y;
        float pulse = smoothstep(0.86, 1.0, fract(along * 0.18 - uTime * 0.25 + h * 7.0)) * t;
        return vec3(t, via, pulse);
      }
      void main() {
        vec3 p = normalize(vObj);
        vec3 a = abs(p);
        vec2 uv = a.x > a.y && a.x > a.z ? p.yz / a.x : a.y > a.z ? p.xz / a.y : p.xy / a.z;
        float face = a.x > a.y && a.x > a.z ? 1.0 : a.y > a.z ? 2.0 : 3.0;
        face += sign(dot(p, vec3(1.0, 2.0, 3.0))) * 5.0;
        vec3 big = traces(uv * 9.0, face);
        vec3 small = traces(uv * 26.0 + 3.0, face + 40.0);
        // chip packages: dark rectangles on a coarse grid
        vec2 cc = floor(uv * 4.0);
        vec2 cf = fract(uv * 4.0);
        float hasChip = step(0.62, hash13(vec3(cc, face + 9.0)));
        float chip = hasChip * (1.0 - step(0.33, abs(cf.x - 0.5))) * (1.0 - step(0.28, abs(cf.y - 0.5)));
        float pins = hasChip * (1.0 - chip) * step(abs(cf.x - 0.5), 0.36) * step(abs(cf.y - 0.5), 0.31) * step(0.5, fract(cf.x * 22.0));

        vec3 silicon = vec3(0.035, 0.05, 0.045) * (0.8 + 0.4 * fbm(p * 12.0, 3));
        vec3 copper = vec3(0.55, 0.32, 0.14);
        vec3 col = silicon;
        col = mix(col, copper * 0.8, max(big.x, small.x * 0.7));
        col = mix(col, vec3(0.75, 0.7, 0.6), max(big.y, small.y) * 0.8);
        col = mix(col, vec3(0.6, 0.6, 0.62), pins);
        col = mix(col, vec3(0.025, 0.027, 0.03), chip);

        vec3 N = normalize(vWN);
        vec3 L = normalize(uSun - vWP);
        vec3 V = normalize(cameraPosition - vWP);
        float ndl = max(dot(N, L), 0.0);
        vec3 H = normalize(L + V);
        float metal = max(max(big.x, small.x), pins);
        float spec = pow(max(dot(N, H), 0.0), 40.0) * metal * 0.6;
        vec3 c = col * (ndl * 1.3 + 0.02) + vec3(1.0, 0.85, 0.65) * spec * ndl;
        // current flowing through the traces (this is what emits light)
        c += vec3(1.0, 0.62, 0.25) * (big.z * 1.8 + small.z * 0.9);
        // status LEDs on some chips
        float led = hasChip * (1.0 - smoothstep(0.03, 0.05, length(cf - vec2(0.72, 0.68)))) * step(0.5, sin(uTime * 1.3 + hash13(vec3(cc, face)) * 20.0) * 0.5 + 0.5);
        c += vec3(0.55, 0.85, 1.3) * led * 1.5;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
}
