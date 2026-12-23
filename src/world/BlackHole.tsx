// Contact: a physically inspired black hole. Each pixel's ray is bent around the hole
// (Schwarzschild photon paths, integrated numerically), so the far side of the accretion
// disk arcs over the shadow and background stars are lensed.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { BLACK_HOLE, clock } from './layout.ts'
import { NOISE } from './shaders.ts'

export default function BlackHole({ quality }: { quality: number }) {
  const Q = BLACK_HOLE.rs * 18
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBH: { value: BLACK_HOLE.pos },
          uRs: { value: BLACK_HOLE.rs },
          uQ: { value: Q },
          uDiskN: { value: BLACK_HOLE.diskN },
          uTime: { value: 0 },
        },
        defines: { STEPS: quality > 1 ? 150 : quality > 0 ? 110 : 70 },
        vertexShader: /* glsl */ `
          varying vec3 vWP;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWP = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: /* glsl */ `
          ${NOISE}
          uniform vec3 uBH, uDiskN; uniform float uRs, uQ, uTime;
          varying vec3 vWP;
          vec3 stars(vec3 d) {
            vec3 c = vec3(0.0);
            for (int k = 0; k < 2; k++) {
              float sc = k == 0 ? 120.0 : 300.0;
              vec3 q = d * sc;
              vec3 i = floor(q);
              vec3 f = fract(q) - 0.5;
              float h = hash13(i + float(k) * 13.0);
              if (h > 0.988) c += vec3(0.85, 0.92, 1.0) * smoothstep(0.22, 0.0, length(f)) * (h - 0.988) * 60.0;
            }
            return c + vec3(0.003, 0.006, 0.012) * fbm(d * 3.0, 3);
          }
          void main() {
            vec3 ro = cameraPosition;
            vec3 rd = normalize(vWP - ro);
            vec3 p = (ro - uBH) / uRs;
            vec3 v = rd;
            float Q = uQ / uRs;
            float b = dot(p, v);
            float c = dot(p, p) - Q * Q;
            float disc = b * b - c;
            if (disc < 0.0) discard;
            float t0 = -b - sqrt(disc);
            if (t0 > 0.0) p += v * t0;
            float imp = length(cross(p, v));
            vec3 hv = cross(p, v);
            float h2 = dot(hv, hv);
            vec3 e1 = normalize(cross(uDiskN, vec3(0.0, 0.0, 1.0)));
            vec3 e2 = cross(uDiskN, e1);

            vec3 col = vec3(0.0);
            float alpha = 0.0;
            bool captured = false;
            float prevSide = dot(p, uDiskN);
            for (int i = 0; i < STEPS; i++) {
              float r = length(p);
              if (r < 1.0) { captured = true; break; }
              if (r > Q * 1.02 && dot(p, v) > 0.0) break;
              float dt = clamp(0.07 * r, 0.04, 1.6);
              v += -1.5 * h2 * p / pow(r, 5.0) * dt;
              v = normalize(v);
              vec3 np = p + v * dt;
              float side = dot(np, uDiskN);
              if (side * prevSide < 0.0) {
                vec3 hit = mix(p, np, prevSide / (prevSide - side));
                float hr = length(hit);
                if (hr > 2.6 && hr < 15.0) {
                  float x = (hr - 2.6) / 12.4;
                  float phi = atan(dot(hit, e2), dot(hit, e1));
                  float swirl = phi + uTime * 1.6 / pow(hr, 1.5);
                  float n = fbm(vec3(cos(swirl) * hr * 0.9, sin(swirl) * hr * 0.9, hr * 0.6), 4);
                  float streak = 0.72 + 0.28 * sin(hr * 5.0 + n * 9.0);
                  vec3 hot = vec3(1.7, 1.65, 1.6);
                  vec3 gold = vec3(1.6, 1.1, 0.5);
                  vec3 orange = vec3(1.2, 0.45, 0.14);
                  vec3 dc = x < 0.3 ? mix(hot, gold, x / 0.3) : mix(gold, orange, clamp((x - 0.3) / 0.6, 0.0, 1.0));
                  float intensity = pow(1.0 - x, 1.4) * 2.4 * (0.45 + 0.75 * n) * streak;
                  // Doppler beaming: the side moving toward us is brighter
                  vec3 tang = normalize(cross(uDiskN, hit));
                  float beta = 0.55 / sqrt(hr);
                  float D = clamp(1.0 + beta * dot(tang, -v) * 1.3, 0.35, 1.9);
                  intensity *= D * D * D;
                  float a = clamp((0.35 + 0.65 * n) * smoothstep(0.0, 0.05, x) * (1.0 - smoothstep(0.75, 1.0, x)) * 1.1, 0.0, 1.0);
                  col += (1.0 - alpha) * dc * intensity * a;
                  alpha += (1.0 - alpha) * a;
                }
              }
              prevSide = side;
              p = np;
              if (alpha > 0.98) break;
            }
            float bgA = captured ? 1.0 : 1.0 - smoothstep(Q * 0.4, Q * 0.95, imp);
            vec3 bg = captured ? vec3(0.0) : stars(normalize(v)) * bgA;
            col += (1.0 - alpha) * bg;
            alpha += (1.0 - alpha) * bgA;
            gl_FragColor = vec4(col, alpha);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    [quality, Q],
  )
  useEffect(() => () => mat.dispose(), [mat])
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ camera }) => {
    mat.uniforms.uTime.value = clock.t
    if (ref.current) ref.current.quaternion.copy(camera.quaternion)
  })
  return (
    <mesh ref={ref} position={BLACK_HOLE.pos} material={mat} renderOrder={5}>
      <planeGeometry args={[Q * 2.2, Q * 2.2]} />
    </mesh>
  )
}
