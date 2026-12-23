// "Who are you hiring?": four wormholes in natural star colors, one per role.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { isTap } from './input.ts'
import { portfolio, type RoleId } from '../content/portfolio.ts'
import { useStore } from '../store.ts'
import { clock, ERUPTION } from './layout.ts'
import { NOISE } from './shaders.ts'

export const WORMHOLE_COLORS: Record<RoleId, [number, number, number]> = {
  'ai-ml': [1.35, 0.95, 0.45], // gold
  'data-scientist': [0.55, 0.78, 1.45], // blue
  'data-engineer': [1.25, 1.27, 1.35], // white
  'forward-deployed': [1.45, 0.6, 0.22], // orange
}

/** Local positions in the opening shot's frame, for any aspect ratio. */
export function wormholeSlots(aspect: number) {
  const visH = 2 * Math.tan(THREE.MathUtils.degToRad(55 / 2)) * ERUPTION.distance
  const visW = visH * aspect
  if (aspect < 0.9) {
    const sp = Math.min(visW * 0.44, visH * 0.24)
    return { radius: sp * 0.36, pos: [[-0.5, 0.05], [0.5, 0.05], [-0.5, -1.0], [0.5, -1.0]].map(([x, y]) => new THREE.Vector3(x * sp, y * sp * 1.25, 0)) }
  }
  const sp = Math.min(visW * 0.2, visH * 0.42)
  return { radius: sp * 0.33, pos: [-1.5, -0.5, 0.5, 1.5].map((x) => new THREE.Vector3(x * sp, visH * 0.04, 0)) }
}
export const wormholeWorld = (local: THREE.Vector3) => local.clone().applyQuaternion(ERUPTION.quat).add(ERUPTION.center)

export default function Mission() {
  const scene = useStore((s) => s.scene)
  const setRole = useStore((s) => s.setRole)
  const go = useStore((s) => s.go)
  const { size } = useThree()
  const slots = wormholeSlots(size.width / size.height)
  const [gone, setGone] = useState(false)
  const fade = useRef(0)
  const mats = useMemo(
    () =>
      portfolio.roles.map(
        (r, i) =>
          new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(...WORMHOLE_COLORS[r.id]) }, uFade: { value: 0 }, uSeed: { value: i * 3.7 }, uHover: { value: 0 } },
            vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
            fragmentShader: /* glsl */ `
              ${NOISE}
              uniform float uTime, uFade, uSeed, uHover; uniform vec3 uColor; varying vec2 vUv;
              void main() {
                vec2 p = (vUv - 0.5) * 2.0;
                float r = length(p);
                if (r > 1.0) discard;
                float a = atan(p.y, p.x);
                float sw = a + 2.2 / (r + 0.25) - uTime * (0.5 + uHover * 0.4);
                float arms = fbm(vec3(cos(sw) * 2.0, sin(sw) * 2.0, r * 3.0 + uSeed), 4);
                float ring = exp(-pow((r - 0.62) / 0.16, 2.0));
                float body = smoothstep(1.0, 0.55, r) * smoothstep(0.12, 0.42, r);
                float throat = smoothstep(0.32, 0.0, r);
                vec3 c = uColor * (ring * 0.9 + body * arms * 0.85) * (0.8 + uHover * 0.35);
                c = mix(c, vec3(0.0), throat * 0.9);
                c += uColor * 0.5 * exp(-pow((r - 0.27) / 0.035, 2.0));
                float alpha = smoothstep(1.0, 0.8, r);
                gl_FragColor = vec4(c * alpha * uFade, alpha * uFade);
              }`,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
      ),
    [],
  )
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats])
  const hover = useRef<number>(-1)

  useFrame((_, dt) => {
    const leaving = scene !== 'mission'
    fade.current = THREE.MathUtils.clamp(fade.current + (leaving ? -dt / 1.2 : dt / 1.4), 0, 1)
    if (leaving && fade.current <= 0 && !gone) setGone(true)
    mats.forEach((m, i) => {
      m.uniforms.uTime.value = clock.t
      m.uniforms.uFade.value = fade.current
      m.uniforms.uHover.value = THREE.MathUtils.lerp(m.uniforms.uHover.value, hover.current === i ? 1 : 0, 0.1)
    })
  })
  useEffect(() => {
    if (scene === 'mission') {
      setGone(false)
    }
  }, [scene])

  if (gone) return null
  return (
    <group position={ERUPTION.center} quaternion={ERUPTION.quat}>
      {portfolio.roles.map((r, i) => (
        <mesh
          key={r.id}
          position={slots.pos[i]}
          material={mats[i]}
          onClick={(e) => {
            if (scene !== 'mission' || !isTap(e)) return
            e.stopPropagation()
            setRole(r.id)
            go('explore')
          }}
          onPointerOver={() => {
            hover.current = i
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            hover.current = -1
            document.body.style.cursor = ''
          }}
        >
          <planeGeometry args={[slots.radius * 2, slots.radius * 2]} />
        </mesh>
      ))}
    </group>
  )
}
