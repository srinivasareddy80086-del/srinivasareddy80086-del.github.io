// The 3D world: one continuous scene. Loaded lazily so Quick View never downloads three.js.
import { lazy, Suspense, useEffect, useState } from 'react'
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
            setDpr((d) => Math.max(1, d - 0.25))
            setQuality((q) => {
              // Already at the lowest setting and still slow: offer Quick View.
              if (q === 0) useStore.getState().setSlowOffer(true)
              return Math.max(0, q - 1)
            })
          }}
        />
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
