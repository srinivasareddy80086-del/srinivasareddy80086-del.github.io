// A star collapses, erupts in white, gold, orange and blue, and the debris settles into the full name.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useStore } from '../store.ts'
import { ERUPTION } from './layout.ts'
import { glowTexture } from './shaders.ts'
import { NAME_FONT, nameBox, nameScreen, SAMPLE_PX, sampleWidth } from '../ui/nameBox.ts'
import { SETTLED_AT, useEruption } from '../ui/eruptionState.ts'

export { SETTLED_AT, useEruption }

const DIST = ERUPTION.distance

/** Name lines and placement for a window size, in screen pixels and in world units. */
export function nameLayout(w: number, h: number) {
  const L = nameScreen(w, h)
  const visH = 2 * Math.tan(THREE.MathUtils.degToRad(55 / 2)) * DIST
  const visW = visH * (w / h)
  return { ...L, visH, visW, worldW: (L.widthPx / w) * visW }
}

async function sampleName(lines: string[], maxPoints: number) {
  try {
    await document.fonts.load(NAME_FONT)
  } catch {
    /* fall back to whatever font is available */
  }
  const fontPx = SAMPLE_PX
  const lineH = fontPx * 1.02
  const c = document.createElement('canvas')
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.font = NAME_FONT
  const w = sampleWidth(lines) ?? Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 20
  const h = Math.ceil(lineH * lines.length) + 20
  c.width = w
  c.height = h
  g.font = NAME_FONT
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  // Place each baseline where the browser puts it in a line box of the same height, so the printed
  // name in the HUD and the particle name line up exactly.
  const m = g.measureText(lines[0])
  if (m.fontBoundingBoxAscent && m.fontBoundingBoxDescent) {
    const A = m.fontBoundingBoxAscent
    const D = m.fontBoundingBoxDescent
    g.textBaseline = 'alphabetic'
    lines.forEach((l, i) => g.fillText(l, w / 2, 10 + lineH * i + (lineH - (A + D)) / 2 + A))
  } else {
    g.textBaseline = 'middle'
    lines.forEach((l, i) => g.fillText(l, w / 2, 10 + lineH * (i + 0.5)))
  }
  const data = g.getImageData(0, 0, w, h).data
  // Choose a grid step that yields roughly maxPoints samples.
  let filled = 0
  for (let i = 3; i < data.length; i += 4 * 4) if (data[i] > 128) filled++
  const step = Math.max(1.5, Math.sqrt((filled * 4) / maxPoints))
  const pts: number[] = []
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) {
      const jx = x + (Math.random() - 0.5) * step * 0.6
      const jy = y + (Math.random() - 0.5) * step * 0.6
      const ix = Math.min(w - 1, Math.max(0, Math.round(jx)))
      const iy = Math.min(h - 1, Math.max(0, Math.round(jy)))
      if (data[(iy * w + ix) * 4 + 3] > 128) pts.push(jx - w / 2, h / 2 - jy)
    }
  return { pts, w, h, step }
}

export default function Eruption({ quality }: { quality: number }) {
  const { size, gl } = useThree()
  const scene = useStore((s) => s.scene)
  const reduced = useStore((s) => s.reducedMotion)
  const pose = ERUPTION
  const [geo, setGeo] = useState<THREE.BufferGeometry | null>(null)
  const [pointPx, setPointPx] = useState(2)
  const [nameY, setNameY] = useState(0)
  const tRef = useRef(0)
  const leave = useRef(0)
  const [gone, setGone] = useState(false)
  const glowTex = useMemo(glowTexture, [])
  const core = useRef<THREE.Sprite>(null)
  const coreMat = useRef<THREE.SpriteMaterial>(null)
  const ring = useRef<THREE.Mesh>(null)
  const backing = useRef<THREE.Mesh>(null)

  // Build the particles: every particle has a home in the letters of the name.
  useEffect(() => {
    let alive = true
    const L = nameLayout(size.width, size.height)
    const { lines, visH } = L
    const max = quality > 1 ? 16000 : quality > 0 ? 9000 : 5000
    sampleName(lines, max).then(({ pts, w, step }) => {
      if (!alive) return
      const worldW = L.worldW
      const s = worldW / w
      useEruption.setState({ name: nameBox(size.width, size.height, w) })
      setNameY(visH * L.up)
      const n = pts.length / 2
      const target = new Float32Array(n * 3)
      const dir = new Float32Array(n * 3)
      const rand = new Float32Array(n * 4)
      const v = new THREE.Vector3()
      for (let i = 0; i < n; i++) {
        target.set([pts[i * 2] * s, pts[i * 2 + 1] * s + visH * L.up, (Math.random() - 0.5) * 0.3], i * 3)
        v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize()
        dir.set([v.x, v.y, v.z * 0.6], i * 3)
        rand.set([0.3 + Math.pow(Math.random(), 0.7) * 0.9, Math.random(), Math.random(), Math.random()], i * 4)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(target, 3))
      g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3))
      g.setAttribute('aRand', new THREE.BufferAttribute(rand, 4))
      const pxPerUnit = (size.height * gl.getPixelRatio()) / visH
      setPointPx(Math.max(1.2, step * s * pxPerUnit * 1.05))
      setGeo(g)
    })
    return () => {
      alive = false
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uLeave: { value: 0 }, uPx: { value: 2 }, uTime: { value: 0 }, uC: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute vec3 aDir; attribute vec4 aRand;
          uniform float uT, uLeave, uPx, uTime, uC;
          varying vec3 vCol; varying float vA;
          const float COLLAPSE = 0.5;
          void main() {
            float T = uT;
            // The star sits behind the middle of the name.
            vec3 C = vec3(0.0, uC, 0.0);
            // 1. the star contracts and trembles
            float k = smoothstep(0.0, COLLAPSE, T);
            float starR = mix(3.4, 0.5, k * k) * (1.0 + 0.06 * sin(T * 18.0 + aRand.w * 40.0));
            vec3 starPos = C + aDir * starR * (0.35 + 0.65 * aRand.y);
            // 2. eruption with drag
            float tb = max(T - COLLAPSE, 0.0);
            vec3 blast = C + aDir * (0.5 + aRand.x * 30.0 * (1.0 - exp(-tb * 3.2)));
            blast += vec3(-aDir.y, aDir.x, 0.0) * sin(tb * 1.5 + aRand.w * 6.0) * aRand.x * 2.0;
            // 3. debris settles into the letters, each particle on its own schedule
            float s = clamp((T - 1.1 - aRand.y * 0.9) / 1.0, 0.0, 1.0);
            s = s * s * (3.0 - 2.0 * s);
            vec3 curl = vec3(sin(aRand.w * 31.0), cos(aRand.z * 17.0), 0.0) * sin(s * 3.14159) * 3.0;
            vec3 settled = position + vec3(sin(uTime * 0.9 + aRand.w * 30.0), cos(uTime * 0.7 + aRand.z * 30.0), 0.0) * 0.035;
            vec3 pos = T < COLLAPSE ? starPos : mix(blast, settled, s) + curl;
            // leaving: drift outward and fade
            pos += aDir * uLeave * uLeave * 45.0;

            vec3 starCol = vec3(0.85, 0.92, 1.4) * (1.2 + k * 1.2);
            vec3 c1 = vec3(1.5, 1.45, 1.4), c2 = vec3(1.5, 1.05, 0.45), c3 = vec3(1.5, 0.6, 0.2), c4 = vec3(0.6, 0.8, 1.6);
            float pick = aRand.w;
            vec3 blastCol = pick < 0.3 ? c1 : pick < 0.55 ? c2 : pick < 0.8 ? c3 : c4;
            blastCol *= 1.0 + 1.6 * exp(-tb * 4.0);
            vec3 finalCol = aRand.z < 0.12 ? vec3(1.0, 0.62, 0.27) : vec3(0.78, 0.82, 0.9);
            vec3 col = T < COLLAPSE ? starCol : mix(blastCol, finalCol, s);
            vCol = col;
            vA = 1.0 - uLeave;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            gl_PointSize = uPx * mix(1.4, 1.0, s) * (0.8 + aRand.z * 0.4);
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vCol; varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.2, d) * vA * 0.9;
            gl_FragColor = vec4(vCol * a, a);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    [],
  )
  const backingMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uA: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uA; varying vec2 vUv;
          void main(){ vec2 p = (vUv - 0.5) * vec2(1.0, 2.2); float a = smoothstep(0.62, 0.0, length(p)) * uA; gl_FragColor = vec4(0.008, 0.011, 0.02, a); }`,
        transparent: true,
        depthWrite: false,
      }),
    [],
  )
  useEffect(() => () => [mat, backingMat, glowTex].forEach((m) => m.dispose()), [mat, backingMat, glowTex])
  useEffect(() => () => geo?.dispose(), [geo])

  useEffect(() => {
    if (reduced) useEruption.getState().skip()
  }, [reduced])

  // Any key or click during the eruption skips straight to the settled name.
  useEffect(() => {
    if (scene !== 'eruption') return
    const skip = (e: Event) => {
      if (e instanceof KeyboardEvent && (e.key === 'Tab' || e.key === 'Shift')) return
      if (useEruption.getState().t < SETTLED_AT) useEruption.getState().skip()
    }
    window.addEventListener('keydown', skip)
    window.addEventListener('pointerdown', skip)
    return () => {
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
    }
  }, [scene])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const er = useEruption.getState()
    if (!geo) return
    if (er.t >= SETTLED_AT) tRef.current = Math.max(tRef.current, er.t)
    tRef.current += dt
    const T = tRef.current
    if (!er.settled && T >= SETTLED_AT) useEruption.setState({ settled: true })
    useEruption.setState({ t: T })
    if (scene !== 'eruption') {
      leave.current = Math.min(1, leave.current + dt / 1.6)
      if (leave.current >= 1 && !gone) setGone(true)
    }
    mat.uniforms.uT.value = T
    mat.uniforms.uLeave.value = leave.current
    mat.uniforms.uPx.value = pointPx
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uC.value = nameY

    // Core of the star: bright, shrinking, then gone in the eruption.
    const k = Math.min(T / 0.5, 1)
    if (core.current && coreMat.current) {
      const before = T < 0.5
      core.current.position.y = nameY
      // Kept small and soft so the name stays readable in front of it.
      core.current.scale.setScalar(before ? 9 - k * k * 6 : 10 + (T - 0.5) * 34)
      coreMat.current.opacity = before ? 0.35 + k * 0.3 : Math.max(0, 0.65 - (T - 0.5) * 2.2)
    }
    if (ring.current) {
      const tb = T - 0.5
      ring.current.position.y = nameY
      ring.current.visible = tb > 0 && tb < 1.2 && !reduced
      ring.current.scale.setScalar(1 + Math.max(tb, 0) * 40)
      ;(ring.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.2 * (1 - tb / 1.2))
    }
    backingMat.uniforms.uA.value = THREE.MathUtils.smoothstep(T, 0.2, 1.2) * 0.75 * (1 - leave.current)
  })

  if (gone) return null
  return (
    <group position={pose.center} quaternion={pose.quat}>
      <mesh ref={backing} material={backingMat} position={[0, nameY * 0.6, -8]} renderOrder={1}>
        <planeGeometry args={[120, 50]} />
      </mesh>
      <sprite ref={core}>
        <spriteMaterial ref={coreMat} map={glowTex} color={[1.6, 1.5, 1.7]} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
      </sprite>
      <mesh ref={ring} renderOrder={2}>
        <ringGeometry args={[0.992, 1, 128]} />
        <meshBasicMaterial color={[1.3, 1.1, 0.8]} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {geo && <points geometry={geo} material={mat} frustumCulled={false} renderOrder={3} />}
    </group>
  )
}
