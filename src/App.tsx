import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import QuickView from './quick/QuickView.tsx'
import ProjectPage from './quick/ProjectPage.tsx'
import ResumeSheet from './ui/ResumeSheet.tsx'
import { useStore } from './store.ts'
import { chose3D, deviceProfile, isPhone, remember3D } from './device.ts'
import { OpeningLayer } from './ui/Opening.tsx'

// The 3D world (three.js and every scene) is a separate chunk, loaded only when needed.
const World = lazy(() => import('./world/World.tsx'))
// The interface click sound lives with the 3D world's audio; it plays only once that has loaded.
const tick = () => void import('./world/audio.ts').then((a) => a.uiTick())
// The face detection demo's simple 2D board, for devices that get Quick View first or have no 3D.
const DemoPage2D = lazy(() => import('./demo/Page2D.tsx'))
const DevSlots = import.meta.env.DEV ? lazy(() => import('./ui/DevSlots.tsx')) : null

class WorldBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err: unknown) {
    console.warn('3D view failed, opening Quick View instead.', err)
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Loading() {
  return (
    <div className="world-loading" role="status">
      <span>Approaching the system…</span>
    </div>
  )
}

export default function App() {
  const scene = useStore((s) => s.scene)
  const resume = useStore((s) => s.resume)
  const project = useStore((s) => s.project)
  const openResume = useStore((s) => s.openResume)
  const go = useStore((s) => s.go)
  const profile = useMemo(deviceProfile, [])
  const webgl = profile.webgl
  // On a weak device or a slow connection, Quick View comes first; the 3D world stays one tap away.
  const [offer, setOffer] = useState(() => webgl && (profile.weak || profile.slowNet) && !chose3D())
  // A phone that opens the demo page directly starts on the simple 2D board, with no 3D code
  // loaded until "Open the 3D board" is tapped. Visitors who fly in from the chip moon keep 3D.
  const [demoFlat, setDemoFlat] = useState(() => useStore.getState().scene === 'face-demo' && isPhone())
  // The demo page shows the simple 2D board where Quick View would come first.
  const demo2D = scene === 'face-demo' && !project && (!webgl || offer || demoFlat)
  const showQuick = !demo2D && (scene === 'quick' || !webgl || offer || !!project)
  const open3D = useCallback(() => {
    remember3D()
    setOffer(false)
    setDemoFlat(false)
    if (useStore.getState().scene === 'quick') go('explore')
  }, [go])
  const closeResume = useCallback(() => openResume(false), [openResume])
  const fail = useCallback(() => go('quick', { replace: true }), [go])

  useEffect(() => {
    document.documentElement.style.background = showQuick && !demo2D ? '#f5f6f8' : '#070a12'
  }, [showQuick, demo2D])

  return (
    <>
      {project ? (
        <ProjectPage slug={project} canOpen3D={webgl} />
      ) : demo2D ? (
        <Suspense fallback={<div className="world" />}>
          <DemoPage2D canOpen3D={webgl} onOpen3D={open3D} />
        </Suspense>
      ) : showQuick ? (
        <QuickView canOpen3D={webgl} onOpen3D={open3D} notice={offer ? (profile.slowNet ? 'connection' : 'device') : null} />
      ) : (
        <WorldBoundary onFail={fail}>
          <Suspense fallback={scene === 'eruption' ? <div className="world" /> : <Loading />}>
            <World />
          </Suspense>
        </WorldBoundary>
      )}
      {!project && !showQuick && scene === 'eruption' && <OpeningLayer onAction={tick} />}
      {resume && <ResumeSheet onClose={closeResume} />}
      {DevSlots && (
        <Suspense fallback={null}>
          <DevSlots />
        </Suspense>
      )}
    </>
  )
}
