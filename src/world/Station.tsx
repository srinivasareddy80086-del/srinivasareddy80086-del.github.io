// Education station: a rotating ring station orbiting the ocean planet.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { clock, STATION, stationPosition } from './layout.ts'
import { glowTexture } from './shaders.ts'

export default function Station() {
  const R = STATION.size
  const hull = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b8bec6', metalness: 0.6, roughness: 0.45, envMapIntensity: 1.4 }), [])
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3b424c', metalness: 0.5, roughness: 0.55 }), [])
  const panel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#16233a', metalness: 0.8, roughness: 0.3, envMapIntensity: 2 }), [])
  const windowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.95, 0.6) }), [])
  const glow = useMemo(glowTexture, [])
  useEffect(() => () => [hull, dark, panel, windowMat, glow].forEach((m) => m.dispose()), [hull, dark, panel, windowMat, glow])

  const windows = useMemo(() => {
    const n = 36
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2
      return { pos: [Math.cos(a) * (R + 0.46), Math.sin(a) * (R + 0.46), 0] as [number, number, number], rot: a }
    })
  }, [R])

  const group = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Group>(null)
  const navR = useRef<THREE.Sprite>(null)
  const navG = useRef<THREE.Sprite>(null)
  useFrame(() => {
    const t = clock.t
    if (group.current) stationPosition(t, group.current.position)
    if (ring.current) ring.current.rotation.z = t * 0.12
    const blink = (t % 2) < 0.15 ? 1 : 0.05
    if (navR.current) (navR.current.material as THREE.SpriteMaterial).opacity = blink
    if (navG.current) (navG.current.material as THREE.SpriteMaterial).opacity = ((t + 1) % 2) < 0.15 ? 1 : 0.05
  })

  return (
    <group ref={group} rotation={[0.35, 0.6, 0.1]}>
      {/* hub and docking spine */}
      <mesh material={hull} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.9, 0.9, 4.2, 24]} />
      </mesh>
      <mesh material={dark} position={[0, 0, 2.4]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.5, 0.7, 0.8, 16]} />
      </mesh>
      {/* solar arrays */}
      {[-1, 1].map((s) => (
        <group key={s} position={[0, 0, s * 1.7]}>
          <mesh material={dark} position={[s * 0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.08, 0.08, 15, 8]} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} material={panel} position={[side * 5.3, 0, 0]}>
              <boxGeometry args={[4.2, 0.05, 1.5]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* the rotating habitat ring */}
      <group ref={ring}>
        <mesh material={hull}>
          <torusGeometry args={[R, 0.45, 16, 96]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} material={dark} rotation={[0, 0, (i * Math.PI) / 2]} position={[0, 0, 0]}>
            <cylinderGeometry args={[0.12, 0.12, R * 2, 8]} />
          </mesh>
        ))}
        {windows.map((w, i) => (
          <mesh key={i} material={windowMat} position={w.pos} rotation={[0, 0, w.rot]}>
            <boxGeometry args={[0.05, 0.16, 0.3]} />
          </mesh>
        ))}
      </group>
      <sprite ref={navR} position={[-R - 0.2, 0, 0]} scale={0.9}>
        <spriteMaterial map={glow} color={[1.6, 0.2, 0.15]} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
      </sprite>
      <sprite ref={navG} position={[R + 0.2, 0, 0]} scale={0.9}>
        <spriteMaterial map={glow} color={[0.3, 1.5, 0.6]} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
      </sprite>
    </group>
  )
}
