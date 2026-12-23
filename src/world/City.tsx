// Agent city: the Stock Market AI Assistant as a city at night. A question travels as light
// from the Query tower to Search, Analysis and Response. Illustrated, not a recorded run.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { isTap } from './input.ts'
import { create } from 'zustand'
import { portfolio } from '../content/portfolio.ts'
import { useStore } from '../store.ts'
import { CITY, cityLocal, clock, TOWER_HEIGHT, TOWERS } from './layout.ts'
import { glowTexture } from './shaders.ts'
import { scanSound } from './audio.ts'

export type StepId = (typeof TOWERS)[number]['id']
export const useCity = create<{ step: StepId | null; select: (s: StepId | null) => void }>((set) => ({
  step: null,
  select: (step) => {
    if (step) scanSound()
    set({ step })
  },
}))

const SEG = 1.7 // seconds per hop
const PAUSE = 1.6
export const CYCLE = SEG * 3 + PAUSE
/** Which tower the light is at or leaving, for highlighting in the panel. */
export function activeStep(t: number): number {
  const u = t % CYCLE
  return Math.min(3, Math.floor(u / SEG + 0.15))
}

const UP = new THREE.Vector3(0, 1, 0)

function windowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uActive: { value: -1 } },
    vertexShader: /* glsl */ `
      varying vec3 vLocal; varying vec3 vN; varying float vId;
      void main() {
        vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vLocal = position * s;
        vN = normal;
        vId = float(gl_InstanceID);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uActive;
      varying vec3 vLocal; varying vec3 vN; varying float vId;
      float h(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      void main() {
        vec3 facade = vec3(0.018, 0.02, 0.026);
        if (vN.y > 0.5) { gl_FragColor = vec4(facade * 0.7, 1.0); return; }
        float u = abs(vN.x) > 0.5 ? vLocal.z : vLocal.x;
        vec2 cell = floor(vec2(u / 0.11, vLocal.y / 0.13));
        vec2 f = fract(vec2(u / 0.11, vLocal.y / 0.13));
        float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.25, f.y) * step(f.y, 0.75) * step(0.12, vLocal.y);
        float r = h(vec3(cell, vId + sign(vN.x + vN.z) * 7.0));
        // a few windows switch on and off over time
        float flick = h(vec3(cell, floor(uTime * 0.07 + r * 9.0)));
        float lit = step(0.58, mix(r, flick, 0.25));
        vec3 warm = vec3(1.0, 0.66, 0.32), cool = vec3(0.72, 0.84, 1.0);
        vec3 wc = mix(warm, cool, step(0.82, r)) * (0.7 + 0.6 * r);
        float hot = abs(vId - uActive) < 0.5 ? 1.0 : 0.0;
        vec3 c = facade + wc * win * lit * (1.1 + hot * 0.9);
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
}

export default function AgentCity({ quality }: { quality: number }) {
  const scene = useStore((s) => s.scene)
  const near = scene === 'agent-city'
  const glow = useMemo(glowTexture, [])
  const bMat = useMemo(windowMaterial, [])
  const tMat = useMemo(windowMaterial, [])
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), [])

  // Buildings on a street grid, densest in the middle, kept clear of the towers.
  const buildings = useMemo(() => {
    const count = quality > 0 ? 900 : 450
    const mats: THREE.Matrix4[] = []
    const g = 0.62
    const Rp = 10.5
    let seed = 11
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = -18; i <= 18 && mats.length < count; i++)
      for (let j = -18; j <= 18 && mats.length < count; j++) {
        if (i % 5 === 0 || j % 5 === 0) continue // streets
        const x = i * g
        const z = j * g
        const d = Math.hypot(x, z) / Rp
        if (d > 1 || rnd() > 0.9 * Math.pow(1 - d, 0.4)) continue
        if (TOWERS.some((t) => Math.hypot(t.x - x, t.z - z) < 1.1)) continue
        const height = 0.12 + Math.pow(rnd(), 2.2) * 2.0 * Math.pow(1 - d, 1.4) + 0.08
        const fw = g * (0.62 + rnd() * 0.22)
        const fd = g * (0.62 + rnd() * 0.22)
        const p = cityLocal(x, z)
        const n = new THREE.Vector3(x, p.y + CITY.radius, z).normalize()
        const q = new THREE.Quaternion().setFromUnitVectors(UP, n)
        mats.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(fw, height, fd)))
      }
    return mats
  }, [quality])
  const bRef = useRef<THREE.InstancedMesh>(null)
  const tRef = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    if (bRef.current) {
      buildings.forEach((m, i) => bRef.current!.setMatrixAt(i, m))
      bRef.current.instanceMatrix.needsUpdate = true
      bRef.current.computeBoundingSphere()
    }
    if (tRef.current) {
      TOWERS.forEach((t, i) => {
        const p = cityLocal(t.x, t.z)
        const n = new THREE.Vector3(t.x, p.y + CITY.radius, t.z).normalize()
        tRef.current!.setMatrixAt(i, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(UP, n), new THREE.Vector3(0.95, TOWER_HEIGHT, 0.95)))
      })
      tRef.current.instanceMatrix.needsUpdate = true
      tRef.current.computeBoundingSphere()
    }
  }, [buildings])

  // Traffic: small lights moving along the streets.
  const traffic = useMemo(() => {
    const n = quality > 0 ? 260 : 120
    const a = new Float32Array(n * 4)
    let seed = 5
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < n; i++) {
      const street = (Math.floor(rnd() * 7) - 3) * 5 * 0.62
      a.set([street, rnd() < 0.5 ? 0 : 1, 0.5 + rnd() * 1.2, rnd() * 30], i * 4)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('aCar', new THREE.BufferAttribute(a, 4))
    return g
  }, [quality])
  const trafficMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uR: { value: CITY.radius } },
        vertexShader: /* glsl */ `
          attribute vec4 aCar; uniform float uTime; uniform float uR; varying vec3 vC; varying float vA;
          void main() {
            float along = mod(aCar.w + uTime * aCar.z * (mod(aCar.w, 2.0) < 1.0 ? 1.0 : -1.0), 20.0) - 10.0;
            vec2 xz = aCar.y < 0.5 ? vec2(aCar.x, along) : vec2(along, aCar.x);
            float d = length(xz);
            vA = 1.0 - smoothstep(8.0, 10.0, d);
            float y = sqrt(max(uR * uR - d * d, 0.0)) - uR + 0.04;
            vC = mod(aCar.w, 2.0) < 1.0 ? vec3(1.3, 1.1, 0.85) : vec3(1.2, 0.3, 0.15);
            vec4 mv = modelViewMatrix * vec4(xz.x, y, xz.y, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(90.0 / -mv.z, 1.0, 3.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vC; varying float vA;
          void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC * smoothstep(0.5, 0.1, d) * vA, 1.0); }`,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    [],
  )
  useEffect(() => () => [glow, bMat, tMat, box, traffic, trafficMat].forEach((x) => x.dispose()), [glow, bMat, tMat, box, traffic, trafficMat])

  // The question travelling as light between the four towers.
  const tops = useMemo(() => TOWERS.map((t) => cityLocal(t.x, t.z, TOWER_HEIGHT + 0.25)), [])
  const pulse = useRef<THREE.Group>(null)
  const beacons = useRef<(THREE.Sprite | null)[]>([])
  const TRAIL = 12
  const step = useCity((s) => s.step)
  const tmp = new THREE.Vector3()
  const ctrl = new THREE.Vector3()
  const along = (u: number, out: THREE.Vector3) => {
    const seg = Math.min(2, Math.floor(u))
    const f = u - seg
    const a = tops[seg]
    const b = tops[seg + 1]
    ctrl.copy(a).add(b).multiplyScalar(0.5)
    ctrl.y += 2.2
    // quadratic Bezier arc
    return out.copy(a).multiplyScalar((1 - f) * (1 - f)).addScaledVector(ctrl, 2 * f * (1 - f)).addScaledVector(b, f * f)
  }

  useFrame(() => {
    const t = clock.t
    bMat.uniforms.uTime.value = t
    tMat.uniforms.uTime.value = t
    trafficMat.uniforms.uTime.value = t
    const u = (t % CYCLE) / SEG // 0..3 travelling, then paused at Response
    const sel = step ? TOWERS.findIndex((x) => x.id === step) : -1
    tMat.uniforms.uActive.value = sel >= 0 ? sel : activeStep(t)
    if (pulse.current) {
      pulse.current.children.forEach((c, i) => {
        const uu = u - i * 0.035
        const visible = uu > 0 && uu < 3
        c.visible = visible && u < 3
        if (visible) along(uu, c.position)
        const s = (1 - i / TRAIL) * 0.9
        c.scale.setScalar(Math.max(s, 0.05))
      })
    }
    beacons.current.forEach((b, i) => {
      if (!b) return
      const hot = i === (sel >= 0 ? sel : activeStep(t))
      const m = b.material as THREE.SpriteMaterial
      m.opacity = THREE.MathUtils.lerp(m.opacity, hot ? 1 : 0.35, 0.1)
      b.scale.setScalar(hot ? 1.4 + Math.sin(t * 3) * 0.1 : 0.8)
      tmp.copy(tops[i])
      b.position.copy(tmp)
    })
  })

  const select = useCity((s) => s.select)
  return (
    <group position={CITY.center} quaternion={CITY.quat} visible>
      <instancedMesh ref={bRef} args={[box, bMat, buildings.length]} frustumCulled={false} />
      <instancedMesh
        ref={tRef}
        args={[box, tMat, TOWERS.length]}
        frustumCulled={false}
        onClick={(e) => {
          if (!isTap(e)) return
          e.stopPropagation()
          if (e.instanceId != null) select(TOWERS[e.instanceId].id)
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      />
      {near && <points geometry={traffic} material={trafficMat} frustumCulled={false} />}
      {TOWERS.map((t, i) => (
        <sprite key={t.id} ref={(s) => { beacons.current[i] = s }}>
          <spriteMaterial map={glow} color={i === 3 ? [1.4, 0.95, 0.5] : [0.7, 1.05, 1.45]} blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0.4} />
        </sprite>
      ))}
      <group ref={pulse}>
        {Array.from({ length: TRAIL }, (_, i) => (
          <sprite key={i}>
            <spriteMaterial map={glow} color={[0.75, 1.15, 1.6]} blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={1 - i / TRAIL} />
          </sprite>
        ))}
      </group>
    </group>
  )
}

export const CITY_STEPS = portfolio.projects.stockAssistant.steps
