import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { isTap } from './input.ts'
import type { ExperienceId } from '../content/portfolio.ts'
import { useStore } from '../store.ts'
import { BODIES, clock, GIANT, MOONS, moonPosition, RING_NORMAL, SUN_POS, SUN_RADIUS, type BodyDef } from './layout.ts'
import {
  atmosphereMaterial, chipMaterial, gasGiantMaterial, glowTexture, makeRingTexture, planetMaterial, ringMaterial, skyMaterial, sunMaterial,
} from './shaders.ts'

const useDispose = (...things: { dispose: () => void }[]) =>
  useEffect(() => () => things.forEach((t) => t.dispose()), things) // eslint-disable-line react-hooks/exhaustive-deps

/** Ignore the click that ends a mouse-drag steer. */

/* ---------------- Sky: nebulae, stars and drifting dust ---------------- */

export function Sky({ quality }: { quality: number }) {
  const { camera, gl } = useThree()
  const sky = useMemo(() => skyMaterial(quality > 1 ? 5 : 4), [quality])
  const skyGeo = useMemo(() => new THREE.SphereGeometry(100, 48, 24), [])
  const skyRef = useRef<THREE.Mesh>(null)

  const stars = useMemo(() => {
    const count = quality > 1 ? 9000 : quality > 0 ? 6000 : 3500
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const bandN = new THREE.Vector3(0.25, 1, 0.35).normalize()
    const v = new THREE.Vector3()
    const tints = [
      [0.75, 0.85, 1.0], [0.9, 0.95, 1.0], [1.0, 1.0, 1.0], [1.0, 0.93, 0.8], [1.0, 0.82, 0.62],
    ]
    for (let i = 0; i < count; i++) {
      v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize()
      if (i % 3 === 0) {
        // concentrate a third of the stars toward the galactic band
        v.addScaledVector(bandN, -v.dot(bandN) * (0.75 + Math.random() * 0.25)).normalize()
      }
      pos.set([v.x * 8000, v.y * 8000, v.z * 8000], i * 3)
      const b = Math.pow(Math.random(), 6) * 1.6 + 0.08
      const t = tints[Math.floor(Math.random() * tints.length)]
      col.set([t[0] * b, t[1] * b, t[2] * b], i * 3)
      size[i] = 1.2 + Math.pow(Math.random(), 8) * 3.2
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return g
  }, [quality])
  const starMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uPx: { value: gl.getPixelRatio() } },
        vertexShader: /* glsl */ `
          attribute vec3 aColor; attribute float aSize; uniform float uPx; varying vec3 vC;
          void main() {
            vC = aColor;
            vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_Position = p.xyww;
            gl_PointSize = aSize * uPx;
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vC;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d);
            gl_FragColor = vec4(vC * a * a, 1.0);
          }`,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    [gl],
  )
  const starRef = useRef<THREE.Points>(null)

  // Dust close to the ship: it drifts on its own, so open space is never still, and streams past in flight.
  // It wraps around the camera, so there is always some nearby.
  const DUST = 260
  const dust = useMemo(() => {
    const n = quality > 0 ? 1400 : 600
    const pos = new Float32Array(n * 3)
    const vel = new Float32Array(n * 4)
    for (let i = 0; i < n * 3; i++) pos[i] = Math.random() * DUST
    for (let i = 0; i < n; i++) {
      // a shared slow current plus a little wander of its own; w = brightness and warmth
      vel.set([0.9 + (Math.random() - 0.5) * 1.2, 0.25 + (Math.random() - 0.5) * 0.8, 0.5 + (Math.random() - 0.5) * 1.2, Math.random()], i * 4)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aVel', new THREE.BufferAttribute(vel, 4))
    return g
  }, [quality])
  const dustMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uCam: { value: new THREE.Vector3() }, uS: { value: DUST }, uPx: { value: gl.getPixelRatio() }, uTime: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute vec4 aVel;
          uniform vec3 uCam; uniform float uS; uniform float uPx; uniform float uTime; varying float vA; varying float vW;
          void main() {
            vec3 drift = position + aVel.xyz * uTime * 1.6;
            vec3 p = uCam + mod(drift - uCam, uS) - uS * 0.5;
            float d = length(p - uCam);
            vA = (1.0 - smoothstep(uS * 0.25, uS * 0.5, d)) * smoothstep(2.0, 10.0, d) * (0.45 + aVel.w * 0.75);
            vW = aVel.w;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(90.0 / -mv.z, 1.0, 3.6) * uPx;
          }`,
        fragmentShader: /* glsl */ `
          varying float vA; varying float vW;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            vec3 c = mix(vec3(0.55, 0.62, 0.72), vec3(0.75, 0.68, 0.58), step(0.8, vW));
            gl_FragColor = vec4(c * smoothstep(0.5, 0.1, d) * vA * 0.5, 1.0);
          }`,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    [gl],
  )
  useDispose(sky, skyGeo, stars, starMat, dust, dustMat)

  useFrame(() => {
    skyRef.current?.position.copy(camera.position)
    starRef.current?.position.copy(camera.position)
    sky.uniforms.uTime.value = clock.t
    dustMat.uniforms.uCam.value.copy(camera.position)
    dustMat.uniforms.uTime.value = clock.t
  })

  return (
    <>
      <mesh ref={skyRef} geometry={skyGeo} material={sky} frustumCulled={false} renderOrder={-10} />
      <points ref={starRef} geometry={stars} material={starMat} frustumCulled={false} renderOrder={-9} />
      <points geometry={dust} material={dustMat} frustumCulled={false} />
    </>
  )
}

/* ---------------- Sun ---------------- */

export function Sun() {
  const mat = useMemo(sunMaterial, [])
  const glow = useMemo(glowTexture, [])
  const ref = useRef<THREE.Mesh>(null)
  useDispose(mat, glow)
  useFrame(() => {
    mat.uniforms.uTime.value = clock.t
    if (ref.current) ref.current.rotation.y = clock.t * 0.02
  })
  return (
    <group position={SUN_POS}>
      <mesh ref={ref} material={mat}>
        <sphereGeometry args={[SUN_RADIUS, 64, 32]} />
      </mesh>
      <sprite scale={[SUN_RADIUS * 9, SUN_RADIUS * 9, 1]}>
        <spriteMaterial map={glow} color={[1.0, 0.62, 0.32]} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <sprite scale={[SUN_RADIUS * 3.2, SUN_RADIUS * 3.2, 1]}>
        <spriteMaterial map={glow} color={[1.6, 1.2, 0.85]} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight intensity={2.6} decay={0} color="#fff1dc" />
    </group>
  )
}

/* ---------------- Rocky / ocean planets ---------------- */

function Planet({ body, quality }: { body: BodyDef; quality: number }) {
  const mat = useMemo(
    () => (body.kind === 'chip' ? chipMaterial(SUN_POS) : planetMaterial(body.look, SUN_POS, body.radius, quality > 0 ? 6 : 4)),
    [body, quality],
  )
  const atmo = useMemo(
    () => (body.look.atmoAmount ? atmosphereMaterial(body.look.atmo ?? '#6a9fd8', SUN_POS, body.look.atmoAmount) : null),
    [body],
  )
  useDispose(mat, ...(atmo ? [atmo] : []))
  const ref = useRef<THREE.Mesh>(null)
  const go = useStore((s) => s.go)
  useFrame(() => {
    mat.uniforms.uTime.value = clock.t
    if (ref.current) ref.current.rotation.y = clock.t * body.spin
  })
  const select = () => go(body.id)
  return (
    <group position={body.pos}>
      <mesh
        ref={ref}
        material={mat}
        onClick={(e) => {
          if (!isTap(e)) return
          e.stopPropagation()
          select()
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <sphereGeometry args={[body.radius, 96, 48]} />
      </mesh>
      {atmo && (
        <mesh material={atmo} scale={1.035}>
          <sphereGeometry args={[body.radius, 64, 32]} />
        </mesh>
      )}
    </group>
  )
}

export function Planets({ quality }: { quality: number }) {
  return (
    <>
      {BODIES.map((b) => (
        <Planet key={b.id} body={b} quality={quality} />
      ))}
    </>
  )
}

/* ---------------- Experience: banded gas giant, rings and three moons ---------------- */

function Moon({ index, quality }: { index: number; quality: number }) {
  const def = MOONS[index]
  const mat = useMemo(() => planetMaterial(def.look, SUN_POS, def.radius, quality > 0 ? 6 : 4), [def, quality])
  const atmo = useMemo(
    () => (def.look.atmoAmount ? atmosphereMaterial(def.look.atmo ?? '#9cc4e6', SUN_POS, def.look.atmoAmount) : null),
    [def],
  )
  useDispose(mat, ...(atmo ? [atmo] : []))
  const group = useRef<THREE.Group>(null)
  const mesh = useRef<THREE.Mesh>(null)
  const setMoon = useStore((s) => s.setMoon)
  useFrame(() => {
    if (group.current) moonPosition(def, clock.t, group.current.position)
    if (mesh.current) mesh.current.rotation.y = clock.t * 0.06
  })
  const select = () => setMoon(def.id as ExperienceId)
  return (
    <group ref={group}>
      <mesh
        ref={mesh}
        material={mat}
        onClick={(e) => {
          if (!isTap(e)) return
          e.stopPropagation()
          select()
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <sphereGeometry args={[def.radius, 64, 32]} />
      </mesh>
      {atmo && (
        <mesh material={atmo} scale={1.04}>
          <sphereGeometry args={[def.radius, 48, 24]} />
        </mesh>
      )}
    </group>
  )
}

export function GasGiant({ quality }: { quality: number }) {
  const ringTex = useMemo(makeRingTexture, [])
  const mat = useMemo(
    () => gasGiantMaterial(SUN_POS, GIANT.pos, GIANT.radius, RING_NORMAL, GIANT.ringIn, GIANT.ringOut, ringTex),
    [ringTex],
  )
  const rMat = useMemo(
    () => ringMaterial(SUN_POS, GIANT.pos, GIANT.radius, RING_NORMAL, GIANT.ringIn, GIANT.ringOut, ringTex),
    [ringTex],
  )
  const atmo = useMemo(() => atmosphereMaterial('#c9b89a', SUN_POS, 0.1), [])
  useDispose(ringTex, mat, rMat, atmo)
  const ref = useRef<THREE.Mesh>(null)
  const go = useStore((s) => s.go)
  useFrame(() => {
    mat.uniforms.uTime.value = clock.t
    if (ref.current) ref.current.rotation.y = clock.t * 0.03
  })
  const select = () => go('experience', { moon: null })
  return (
    <>
      <group position={GIANT.pos} quaternion={GIANT.tilt}>
        <mesh
          ref={ref}
          material={mat}
          onClick={(e) => {
            if (!isTap(e)) return
            e.stopPropagation()
            select()
          }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <sphereGeometry args={[GIANT.radius, 128, 64]} />
        </mesh>
        <mesh material={atmo} scale={1.025}>
          <sphereGeometry args={[GIANT.radius, 64, 32]} />
        </mesh>
        <mesh material={rMat} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
          <ringGeometry args={[GIANT.ringIn, GIANT.ringOut, 256, 1]} />
        </mesh>
      </group>
      {MOONS.map((m, i) => (
        <Moon key={m.id} index={i} quality={quality} />
      ))}
    </>
  )
}
