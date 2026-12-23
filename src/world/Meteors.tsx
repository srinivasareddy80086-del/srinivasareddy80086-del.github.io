// Six meteors drift through the start area; flying into one (or clicking it) shatters it and
// reveals a fact. A seventh, brighter meteor shatters into the résumé.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { isTap } from './input.ts'
import { useStore } from '../store.ts'
import { clock, METEORS, meteorPosition } from './layout.ts'
import { glowTexture, NOISE } from './shaders.ts'
import { flight } from './Ship.tsx'
import { impactSound } from './audio.ts'

/* ---------------- debris bursts (shared by meteors and the résumé impact) ---------------- */

interface Burst {
  origin: THREE.Vector3
  start: number
  scale: number
  warm: boolean
}
const bursts: Burst[] = []
export function spawnBurst(origin: THREE.Vector3, scale = 1, warm = false) {
  bursts.push({ origin: origin.clone(), start: performance.now() / 1000, scale, warm })
  if (bursts.length > 4) bursts.shift()
  impactSound()
}

const SHARDS = 48
const BURST_LIFE = 2.4

export function Bursts() {
  const reduced = useStore((s) => s.reducedMotion)
  const geo = useMemo(() => new THREE.TetrahedronGeometry(1, 0), [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6b6258', roughness: 0.9, metalness: 0.1 }), [])
  const glow = useMemo(glowTexture, [])
  const dirs = useMemo(
    () => Array.from({ length: SHARDS }, () => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(0.5 + Math.random())),
    [],
  )
  const spins = useMemo(() => Array.from({ length: SHARDS }, () => new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(4)), [])
  const sizes = useMemo(() => Array.from({ length: SHARDS }, () => 0.15 + Math.random() * 0.45), [])
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([])
  const flashes = useRef<(THREE.Sprite | null)[]>([])
  useEffect(() => () => [geo, mat, glow].forEach((x) => x.dispose()), [geo, mat, glow])
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const s = new THREE.Vector3()
  useFrame(() => {
    const now = performance.now() / 1000
    for (let b = 0; b < 4; b++) {
      const mesh = meshes.current[b]
      const flash = flashes.current[b]
      const burst = bursts[b]
      const age = burst ? now - burst.start : 99
      const alive = age < BURST_LIFE
      if (mesh) mesh.visible = alive
      if (flash) flash.visible = alive && !reduced && age < 0.8
      if (!alive || !burst || !mesh) continue
      const k = 1 - Math.exp(-age * 2.2)
      for (let i = 0; i < SHARDS; i++) {
        p.copy(burst.origin).addScaledVector(dirs[i], k * 14 * burst.scale)
        q.setFromEuler(e.set(spins[i].x * age, spins[i].y * age, spins[i].z * age))
        const fade = 1 - THREE.MathUtils.smoothstep(age, BURST_LIFE * 0.6, BURST_LIFE)
        s.setScalar(sizes[i] * burst.scale * fade + 0.0001)
        mesh.setMatrixAt(i, m.compose(p, q, s))
      }
      mesh.instanceMatrix.needsUpdate = true
      if (flash) {
        flash.position.copy(burst.origin)
        flash.scale.setScalar((6 + age * 30) * burst.scale)
        ;(flash.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.7 * (1 - age / 0.8))
      }
    }
  })
  return (
    <>
      {[0, 1, 2, 3].map((b) => (
        <group key={b}>
          <instancedMesh ref={(x) => { meshes.current[b] = x }} args={[geo, mat, SHARDS]} frustumCulled={false} visible={false} />
          <sprite ref={(x) => { flashes.current[b] = x }} visible={false}>
            <spriteMaterial map={glow} color={[1.6, 1.15, 0.7]} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
          </sprite>
        </group>
      ))}
    </>
  )
}

/** The Résumé button: a burst in front of the camera, then the résumé rises out of it. */
export function ResumeImpact() {
  const resume = useStore((s) => s.resume)
  const fx = useStore((s) => s.resumeFx)
  const { camera } = useThree()
  const last = useRef(false)
  useEffect(() => {
    if (resume && fx && !last.current && performance.now() - lastMeteorBurst > 600) {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
      spawnBurst(camera.position.clone().addScaledVector(fwd, 22), 0.9, true)
    }
    last.current = resume
  }, [resume, fx, camera])
  return null
}
let lastMeteorBurst = -1e9

/* ---------------- meteors ---------------- */

function rockGeometry(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 3)
  const pos = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const n =
      Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 2) * Math.sin(v.z * 3.3 + seed * 3) * 0.22 +
      Math.sin(v.x * 7.0 + seed) * Math.sin(v.y * 6.1) * 0.06
    v.multiplyScalar(1 + n)
    v.x *= 1.25
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

function brightMaterial() {
  // Rock with hot, glowing fissures: the one meteor that emits light.
  const m = new THREE.MeshStandardMaterial({ color: '#4d4640', roughness: 0.85, metalness: 0.1 })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 }
    m.userData.shader = shader
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRock;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRock;\nuniform float uTime;\n${NOISE}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float cr = fbm(vRock * 2.5, 4);
        float vein = 1.0 - smoothstep(0.0, 0.035, abs(cr - 0.5));
        totalEmissiveRadiance += vec3(1.6, 0.75, 0.3) * vein * (0.8 + 0.3 * sin(uTime * 1.7));`,
      )
  }
  return m
}

export default function Meteors() {
  const scene = useStore((s) => s.scene)
  const revealFact = useStore((s) => s.revealFact)
  const openResume = useStore((s) => s.openResume)
  const geos = useMemo(() => METEORS.map((_, i) => rockGeometry(i * 1.7 + 0.4)), [])
  const rock = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6b6258', roughness: 0.95, metalness: 0.05 }), [])
  const bright = useMemo(brightMaterial, [])
  useEffect(() => () => [...geos, rock, bright].forEach((x) => x.dispose()), [geos, rock, bright])
  const refs = useRef<(THREE.Mesh | null)[]>([])
  const hiddenUntil = useRef<number[]>(METEORS.map(() => 0))
  const pos = new THREE.Vector3()

  const shatter = (i: number) => {
    const m = METEORS[i]
    if (clock.t < hiddenUntil.current[i]) return
    hiddenUntil.current[i] = clock.t + 35
    meteorPosition(m, clock.t, pos)
    spawnBurst(pos, m.radius / 3, m.fact === null)
    if (m.fact === null) {
      lastMeteorBurst = performance.now()
      setTimeout(() => openResume(true, true), 350)
    } else revealFact(m.fact)
  }

  useFrame(() => {
    const t = clock.t
    const sh = (bright as THREE.MeshStandardMaterial).userData.shader
    if (sh) sh.uniforms.uTime.value = t
    const active = scene !== 'eruption' && scene !== 'mission'
    METEORS.forEach((m, i) => {
      const mesh = refs.current[i]
      if (!mesh) return
      const visible = t >= hiddenUntil.current[i]
      mesh.visible = visible
      if (!visible) return
      meteorPosition(m, t, mesh.position)
      mesh.rotation.set(t * 0.11 + i, t * 0.07 * (i % 2 ? 1 : -1), t * 0.05)
      if (active && flight.reveal > 0.9 && mesh.position.distanceTo(flight.pos) < m.radius * 1.3 + 3) shatter(i)
    })
  })

  return (
    <>
      {METEORS.map((m, i) => (
        <mesh
          key={i}
          ref={(x) => { refs.current[i] = x }}
          geometry={geos[i]}
          material={m.fact === null ? bright : rock}
          scale={m.radius}
          onClick={(e) => {
            if (!isTap(e) || scene === 'eruption' || scene === 'mission') return
            e.stopPropagation()
            shatter(i)
          }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        />
      ))}
    </>
  )
}
