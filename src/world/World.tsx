// The 3D world: one continuous scene. Loaded lazily so Quick View never downloads three.js.
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useStore } from '../store.ts'
import { deviceProfile } from '../device.ts'
import { clock } from './layout.ts'
import { view } from './input.ts'
import { GasGiant, Planets, Sky, Sun } from './Bodies.tsx'
import Ship from './Ship.tsx'
import Eruption from './Eruption.tsx'
import Hud from './Hud.tsx'
import { LabelProjector, WorldLabels } from './labels.tsx'
import { setAudioScene, setSound } from './audio.ts'
import AgentCity from './City.tsx'
import Station from './Station.tsx'
import BlackHole from './BlackHole.tsx'
import Skills from './Skills.tsx'
import Meteors, { Bursts, ResumeImpact } from './Meteors.tsx'
import Mission from './Mission.tsx'
import ShootingStars from './ShootingStars.tsx'

// The face detection board loads only once the demo is opened.
const FaceBoard = lazy(() => import('./FaceBoard.tsx'))

function WorldClock() {
  const reduced = useStore((s) => s.reducedMotion)
  useFrame((_, dt) => {
    clock.speed = reduced ? 0.3 : 1
    clock.t += Math.min(dt, 0.1) * clock.speed
  })
  return null
}

/**
 * Decides which frames count as evidence that this device is slow. Frames count only while the
 * visitor can see a loaded page: visible, in a focused window, after a warm-up. A window that is
 * open but not drawn on screen, a background tab, a page just returning to view and a page still
 * loading all produce long or uneven gaps between frames that say nothing about the device.
 */
export const slowWatch = { counting: false }
const FIRST_WARMUP_MS = 5000 // after the 3D view starts: shaders compile, textures and the board load
const RETURN_WARMUP_MS = 3000 // after the page is hidden, loses focus or comes back into view
const PAUSE_MS = 1000 // a longer gap between frames is a pause (not drawn, throttled), not a slow frame
const SLOW_FPS = 20 // truly slow, at the lowest quality
const SLOW_SECONDS = 5 // consecutive slow seconds before the notice
const STALLS = 5 // this many long gaps in a row, all while seen: the device cannot draw one frame a second

function SlowWatch({ quality }: { quality: number }) {
  const st = useRef({ readyAt: 0, last: 0, start: 0, frames: 0, slowRun: 0, stalls: 0, loadedAt: 0 })
  useEffect(() => {
    const s = st.current
    const hold = (ms: number) => {
      s.readyAt = Math.max(s.readyAt, performance.now() + ms)
      s.start = 0
      s.slowRun = 0
      slowWatch.counting = false
    }
    hold(FIRST_WARMUP_MS)
    s.loadedAt = performance.now() + FIRST_WARMUP_MS
    const back = () => hold(RETURN_WARMUP_MS)
    document.addEventListener('visibilitychange', back)
    addEventListener('pageshow', back)
    addEventListener('focus', back)
    addEventListener('blur', back)
    return () => {
      document.removeEventListener('visibilitychange', back)
      removeEventListener('pageshow', back)
      removeEventListener('focus', back)
      removeEventListener('blur', back)
      slowWatch.counting = false
    }
  }, [])
  useFrame(() => {
    const s = st.current
    const now = performance.now()
    const gap = s.last ? now - s.last : 0
    s.last = now
    const seen = document.visibilityState === 'visible' && document.hasFocus() && document.readyState === 'complete'
    if (!seen) {
      s.readyAt = Math.max(s.readyAt, now + RETURN_WARMUP_MS)
      s.start = 0
      s.slowRun = 0
      s.stalls = 0
      slowWatch.counting = false
      return
    }
    // One long gap is a pause; long gaps one after another while the page is seen are a device
    // too slow to draw even one frame a second.
    s.stalls = gap > PAUSE_MS && now > s.loadedAt ? s.stalls + 1 : 0
    if (s.stalls >= STALLS) {
      useStore.getState().setSlowOffer(true)
      return
    }
    if (gap > PAUSE_MS) {
      // A pause (a window not drawn on screen fires no event): treat it like coming back into view.
      s.readyAt = Math.max(s.readyAt, now + RETURN_WARMUP_MS)
      s.start = 0
      s.slowRun = 0
    }
    if (now < s.readyAt) {
      slowWatch.counting = false
      return
    }
    slowWatch.counting = true
    if (!s.start) {
      s.start = now
      s.frames = 0
      return
    }
    s.frames++
    const elapsed = now - s.start
    if (elapsed < 1000) return
    const fps = (s.frames * 1000) / elapsed
    s.slowRun = fps < SLOW_FPS ? s.slowRun + 1 : 0
    s.start = now
    s.frames = 0
    // Already at the lowest setting and still truly slow for several seconds: offer Quick View.
    if (quality === 0 && s.slowRun >= SLOW_SECONDS) useStore.getState().setSlowOffer(true)
  })
  return null
}

function Effects({ quality }: { quality: number }) {
  return (
    <EffectComposer multisampling={quality > 1 ? 4 : 0} enableNormalPass={false}>
      {quality > 0 ? <Bloom mipmapBlur luminanceThreshold={1.0} luminanceSmoothing={0.2} intensity={0.55} radius={0.7} /> : <></>}
      <Vignette offset={0.3} darkness={0.55} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}

export default function World() {
  const scene = useStore((s) => s.scene)
  const touch = useStore((s) => s.touch)
  const sound = useStore((s) => s.sound)
  // 2 = full, 1 = lighter, 0 = minimal. The start depends on the device (device.ts); frame drops lower it further.
  const tier = deviceProfile().tier
  const [quality, setQuality] = useState<number>(tier)
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, [1, 1.25, 1.75][tier]))
  // Nothing is drawn while the tab is hidden.
  const [visible, setVisible] = useState(!document.hidden)
  useEffect(() => {
    const onVis = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
  const [showEruption] = useState(scene === 'eruption')
  const [missionSeen, setMissionSeen] = useState(scene === 'mission')
  const [boardSeen, setBoardSeen] = useState(scene === 'face-demo')
  useEffect(() => {
    if (scene === 'mission') setMissionSeen(true)
    if (scene === 'face-demo') setBoardSeen(true)
    setAudioScene(scene)
  }, [scene])

  // A remembered "sound on" starts at the first interaction (browsers block audio before that).
  useEffect(() => {
    if (!sound) return
    const start = () => setSound(true)
    window.addEventListener('pointerdown', start, { once: true })
    window.addEventListener('keydown', start, { once: true })
    return () => {
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the 3D view (e.g. for Quick View) unmounts the canvas, which frees GPU memory.
  useEffect(() => () => setSound(false), [])
  // Leaving the 3D world (Quick View, a project page) releases the WebGL context on purpose; only a loss while it is showing is a failure.
  const [live] = useState(() => ({ on: true }))
  useEffect(() => {
    live.on = true
    return () => {
      live.on = false
    }
  }, [live])

  return (
    <div className="world">
      <Canvas
        dpr={dpr}
        frameloop={visible ? 'always' : 'never'}
        camera={{ fov: 55, near: 0.5, far: 20000, position: [0, 30, 600] }}
        gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping, stencil: false }}
        onCreated={({ gl, camera }) => {
          // Development only: lets the test scripts read the camera, clock and look state.
          if (import.meta.env.DEV) Object.assign(window, { __camera: camera, __clock: clock, __view: view })
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault()
            if (live.on) useStore.getState().go('quick', { replace: true })
          })
        }}
        aria-hidden="true"
      >
        <PerformanceMonitor
          bounds={() => (touch ? [28, 60] : [48, 120])}
          flipflops={3}
          onDecline={() => {
            // Frames the visitor could not see (hidden, background, returning, loading) do not lower quality.
            if (!slowWatch.counting) return
            setDpr((d) => Math.max(1, d - 0.25))
            setQuality((q) => Math.max(0, q - 1))
          }}
        />
        <SlowWatch quality={quality} />
        <WorldClock />
        <color attach="background" args={['#070a12']} />
        <ambientLight intensity={0.3} color="#7f9cc4" />
        <Environment resolution={64} frames={1}>
          <Lightformer form="circle" intensity={2.2} color="#fff1dc" position={[-6, 2, -10]} scale={4} />
          <Lightformer form="rect" intensity={0.25} color="#5f86b8" position={[8, -4, 6]} scale={[12, 6, 1]} />
        </Environment>
        <Sky quality={quality} />
        <Sun />
        <Planets quality={quality} />
        <GasGiant quality={quality} />
        <AgentCity quality={quality} />
        <Station />
        <Skills />
        <BlackHole quality={quality} />
        <ShootingStars />
        <Meteors />
        <Bursts />
        <ResumeImpact />
        <Ship />
        {showEruption && <Eruption quality={quality} />}
        {missionSeen && <Mission />}
        {boardSeen && (
          <Suspense fallback={null}>
            <FaceBoard />
          </Suspense>
        )}
        <LabelProjector />
        <Effects quality={quality} />
      </Canvas>
      <WorldLabels />
      <Hud />
    </div>
  )
}
