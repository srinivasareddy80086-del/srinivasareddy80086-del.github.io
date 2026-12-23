// Meteors streaking past far away, every few seconds, so open space never feels empty.
// Each one fades in and out smoothly (no flashes) and none appear with reduced motion on.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useStore } from '../store.ts'

const POOL = 2

interface Streak {
  start: number
  life: number
  from: THREE.Vector3
  dir: THREE.Vector3
  travel: number
  width: number
  warm: number
}

/** A thin quad stretched from tail to head; the vertex shader turns it to face the camera. */
function streakGeometry() {
  const g = new THREE.BufferGeometry()
  // aEnd: 0 = tail, 1 = head. aSide: -1 / 1 across the streak.
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3))
  g.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 1]), 1))
  g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array([-1, 1, -1, 1]), 1))
  g.setIndex([0, 2, 1, 1, 2, 3])
  return g
}

function streakMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uHead: { value: new THREE.Vector3() }, uTail: { value: new THREE.Vector3() }, uWidth: { value: 1 }, uFade: { value: 0 }, uWarm: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aEnd; attribute float aSide;
      uniform vec3 uHead, uTail; uniform float uWidth;
      varying float vEnd; varying float vSide;
      void main() {
        vec3 p = mix(uTail, uHead, aEnd);
        vec3 along = normalize(uHead - uTail);
        vec3 toCam = normalize(cameraPosition - p);
        vec3 side = normalize(cross(along, toCam));
        p += side * aSide * uWidth * mix(0.25, 1.0, aEnd);
        vEnd = aEnd; vSide = aSide;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFade, uWarm; varying float vEnd; varying float vSide;
      void main() {
        float a = pow(vEnd, 2.2) * (1.0 - vSide * vSide) * uFade;
        vec3 c = mix(vec3(0.95, 1.0, 1.15), vec3(1.3, 1.05, 0.8), uWarm) * (0.9 + 1.4 * pow(vEnd, 8.0));
        gl_FragColor = vec4(c * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    // The quad turns to face the camera, but its winding depends on the direction of travel.
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
}

export default function ShootingStars() {
  const reduced = useStore((s) => s.reducedMotion)
  const scene = useStore((s) => s.scene)
  const { camera } = useThree()
  const geos = useMemo(() => Array.from({ length: POOL }, streakGeometry), [])
  const mats = useMemo(() => Array.from({ length: POOL }, streakMaterial), [])
  useEffect(() => () => [...geos, ...mats].forEach((x) => x.dispose()), [geos, mats])
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const streaks = useRef<(Streak | null)[]>(Array(POOL).fill(null))
  const next = useRef(performance.now() / 1000 + 2.5)
  // Development only: lets the test scripts see when a streak is in flight.
  if (import.meta.env.DEV) (window as unknown as { __streaks: typeof streaks }).__streaks = streaks

  useFrame(() => {
    const now = performance.now() / 1000
    const allowed = !reduced && scene !== 'eruption'
    if (allowed && now > next.current) {
      const slot = streaks.current.findIndex((s) => !s)
      if (slot >= 0) {
        // Somewhere ahead of the camera and a little above the horizon, far beyond the planets near the ship.
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
        const yaw = (Math.random() - 0.5) * 1.3
        const lift = 0.08 + Math.random() * 0.4
        const dir = fwd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
        dir.y += lift
        dir.normalize()
        const dist = 1400 + Math.random() * 900
        const center = camera.position.clone().addScaledVector(dir, dist)
        // Travel across the view, mostly sideways and downward.
        const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize()
        const motion = right.multiplyScalar(Math.random() < 0.5 ? -1 : 1).add(new THREE.Vector3(0, -0.35 - Math.random() * 0.4, 0)).normalize()
        const travel = dist * (0.14 + Math.random() * 0.12)
        streaks.current[slot] = {
          start: now,
          life: 1.1 + Math.random() * 0.8,
          from: center.addScaledVector(motion, -travel / 2),
          dir: motion,
          travel,
          width: dist * 0.0026,
          warm: Math.random() < 0.35 ? 1 : 0,
        }
      }
      next.current = now + 5 + Math.random() * 7
    }
    for (let i = 0; i < POOL; i++) {
      const mesh = meshes.current[i]
      const s = streaks.current[i]
      if (!mesh) continue
      if (!s || !allowed) {
        mesh.visible = false
        if (s && !allowed) streaks.current[i] = null
        continue
      }
      const u = (now - s.start) / s.life
      if (u >= 1) {
        streaks.current[i] = null
        mesh.visible = false
        continue
      }
      // ease out, like something slowing as it burns up
      const e = 1 - Math.pow(1 - u, 1.6)
      const head = s.from.clone().addScaledVector(s.dir, s.travel * e)
      const tail = head.clone().addScaledVector(s.dir, -s.travel * (0.25 + 0.2 * Math.min(1, u * 3)))
      const m = mats[i]
      m.uniforms.uHead.value.copy(head)
      m.uniforms.uTail.value.copy(tail)
      m.uniforms.uWidth.value = s.width
      m.uniforms.uWarm.value = s.warm
      m.uniforms.uFade.value = Math.sin(Math.PI * Math.min(1, u * 1.15))
      mesh.visible = true
    }
  })

  return (
    <>
      {geos.map((g, i) => (
        <mesh key={i} ref={(m) => { meshes.current[i] = m }} geometry={g} material={mats[i]} frustumCulled={false} visible={false} renderOrder={-5} />
      ))}
    </>
  )
}
