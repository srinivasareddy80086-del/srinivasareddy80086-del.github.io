// An illustrative, generic ESP32-S3 development board for the face detection demo: a module under
// a metal shield with its antenna, a camera module, a small screen, a status light, a USB-C port
// and pin headers. No brand marks. Drag to turn it; tap a part to learn what it does.
// Loaded only when the demo is opened.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import type { BoardPartId } from '../content/portfolio.ts'
import { useStore } from '../store.ts'
import { screenText, useDemo } from '../demo/state.ts'
import { BOARD, clock } from './layout.ts'
import { isTap } from './input.ts'

const UP = new THREE.Vector3(0, 1, 0)
const TOP = 0.08 // top surface of the board

/* ---------- materials ---------- */
function useMaterials() {
  return useMemo(
    () => ({
      pcb: new THREE.MeshStandardMaterial({ color: '#1b5240', roughness: 0.5, metalness: 0.05 }),
      pcbEdge: new THREE.MeshStandardMaterial({ color: '#2c4a3a', roughness: 0.7 }),
      gold: new THREE.MeshStandardMaterial({ color: '#d4ab55', roughness: 0.38, metalness: 0.75 }),
      shield: new THREE.MeshStandardMaterial({ color: '#c3c7cc', roughness: 0.42, metalness: 0.6 }),
      module: new THREE.MeshStandardMaterial({ color: '#1b2622', roughness: 0.6 }),
      plastic: new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.62 }),
      steel: new THREE.MeshStandardMaterial({ color: '#d6d9dd', roughness: 0.3, metalness: 0.65 }),
      lens: new THREE.MeshPhysicalMaterial({ color: '#0c1220', roughness: 0.05, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }),
      flex: new THREE.MeshStandardMaterial({ color: '#8a5a22', roughness: 0.45, metalness: 0.1 }),
      silk: new THREE.MeshBasicMaterial({ color: '#cfd6d2', toneMapped: false }),
      ceramic: new THREE.MeshStandardMaterial({ color: '#b39a72', roughness: 0.6 }),
      hit: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
      select: new THREE.LineBasicMaterial({ color: '#8fd0ff', toneMapped: false }),
    }),
    [],
  )
}

/* ---------- the screen: text drawn on a canvas ---------- */
function useScreen() {
  const canvas = useMemo(() => Object.assign(document.createElement('canvas'), { width: 512, height: 304 }), [])
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [canvas])
  // One string per screen state, so camera frames redraw the screen only when its words change.
  const key = useDemo((s) => {
    const t = screenText(s)
    return [t.tone, ...t.lines].join('\n')
  })
  useEffect(() => {
    const g = canvas.getContext('2d')!
    const [tone, ...lines] = key.split('\n')
    g.fillStyle = tone === 'off' ? '#050608' : '#06101c'
    g.fillRect(0, 0, canvas.width, canvas.height)
    if (tone !== 'off') {
      g.fillStyle = tone === 'face' ? '#9ff0b8' : tone === 'none' ? '#ffc58a' : '#d9ecff'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      const size = lines.length > 2 || lines.some((l) => l.length > 10) ? 64 : 80
      g.font = `600 ${size}px "Saira Extra Condensed", "Arial Narrow", sans-serif`
      lines.forEach((l, i) => g.fillText(l, canvas.width / 2, canvas.height / 2 + (i - (lines.length - 1) / 2) * size * 1.08))
    }
    tex.needsUpdate = true
  }, [canvas, tex, key])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/* ---------- a selectable part ---------- */
type Box = { box: [number, number, number]; at: [number, number, number] }
function HitBox({ id, box, at, selected }: Box & { id: BoardPartId; selected: boolean }) {
  const setPart = useDemo((s) => s.setPart)
  const M = useMaterials()
  const geo = useMemo(() => new THREE.BoxGeometry(...box), [box])
  const edges = useMemo(() => new THREE.EdgesGeometry(geo), [geo])
  return (
    <>
      <mesh
        geometry={geo}
        position={at}
        material={M.hit}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (!isTap(e)) return
          e.stopPropagation()
          setPart(selected ? null : id)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => (document.body.style.cursor = '')}
      />
      {selected && <lineSegments geometry={edges} position={at} material={M.select} />}
    </>
  )
}
function Part({ id, boxes, children }: { id: BoardPartId; boxes: Box[]; children: React.ReactNode }) {
  const selected = useDemo((s) => s.part === id)
  return (
    <group>
      {children}
      {boxes.map((b, i) => (
        <HitBox key={i} id={id} {...b} selected={selected} />
      ))}
    </group>
  )
}

/* ---------- small repeated details ---------- */
function Instanced({ items, geo, material }: { items: { p: [number, number, number]; s?: [number, number, number] }[]; geo: THREE.BufferGeometry; material: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = new THREE.Matrix4()
    items.forEach((it, i) => {
      m.compose(new THREE.Vector3(...it.p), new THREE.Quaternion(), new THREE.Vector3(...(it.s ?? [1, 1, 1])))
      ref.current!.setMatrixAt(i, m)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [items])
  return <instancedMesh ref={ref} args={[geo, material, items.length]} />
}

function BoardModel() {
  const M = useMaterials()
  const screenTex = useScreen()
  const tone = useDemo((s) => screenText(s).tone)
  const power = useDemo((s) => s.power)
  const led = useRef<THREE.MeshBasicMaterial>(null)
  const reduced = useStore((s) => s.reducedMotion)

  const pinGeo = useMemo(() => new THREE.BoxGeometry(0.09, 0.62, 0.09), [])
  const cube = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const pins = useMemo(() => {
    const out: { p: [number, number, number] }[] = []
    for (const z of [-2.95, 2.95]) for (let i = 0; i < 20; i++) out.push({ p: [-4.5 + i * 0.47, TOP + 0.3, z] })
    return out
  }, [])
  // Small resistors and capacitors in a few clear areas (seeded, so the board never changes).
  const smd = useMemo(() => {
    let seed = 11
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const zones: [number, number, number, number][] = [[0.9, 2.2, -2.3, -0.5], [0.9, 4.3, 0.5, 2.3], [-4.5, -3.9, -2.2, 2.2], [3.6, 4.4, -1.6, 0.0]]
    const res: { p: [number, number, number]; s: [number, number, number] }[] = []
    const cap: { p: [number, number, number]; s: [number, number, number] }[] = []
    zones.forEach(([x0, x1, z0, z1]) => {
      for (let i = 0; i < 9; i++) {
        const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0)
        const turned = r() > 0.5
        const item = { p: [x, TOP + 0.04, z] as [number, number, number], s: (turned ? [0.12, 0.08, 0.24] : [0.24, 0.08, 0.12]) as [number, number, number] }
        ;(r() > 0.5 ? res : cap).push(item)
      }
    })
    return { res, cap }
  }, [])
  const pads = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = []
    // castellated pads along the module's long sides
    for (let i = 0; i < 12; i++) for (const z of [-1.26, 1.66]) out.push({ p: [-2.9 + i * 0.3, TOP + 0.13, z], s: [0.14, 0.02, 0.18] })
    return out
  }, [])

  useFrame(() => {
    if (!led.current) return
    const blink = power === 'booting' ? (reduced ? 1 : 0.5 + 0.5 * Math.sin(clock.t * 14)) : 1
    const c = tone === 'face' ? [0.35, 2.2, 0.8] : tone === 'none' ? [1.6, 0.55, 0.12] : power === 'off' ? [0.06, 0.07, 0.07] : [0.5, 1.0, 1.7]
    led.current.color.setRGB(c[0] * blink, c[1] * blink, c[2] * blink)
  })

  return (
    <group>
      {/* the board itself */}
      <RoundedBox args={[10, 0.16, 6.6]} radius={0.12} smoothness={3} material={M.pcb} />
      {[[-4.6, -3.0], [4.6, -3.0], [-4.6, 3.0], [4.6, 3.0]].map(([x, z]) => (
        <mesh key={`${x}${z}`} material={M.gold} position={[x, TOP + 0.002, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.16, 0.28, 24]} />
        </mesh>
      ))}
      {/* silkscreen outlines around the parts (no marks or names) */}
      {[
        [-1.55, 0.2, 4.35, 3.1],
        [1.65, -1.4, 1.75, 1.75],
        [2.95, 1.25, 3.25, 2.05],
      ].map(([x, z, w, d], i) => (
        <lineSegments key={i} position={[x, TOP + 0.003, z]} material={M.silk}>
          <edgesGeometry args={[new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)]} />
        </lineSegments>
      ))}

      {/* ESP32-S3 module: its own small board, a metal shield over the chip, and the antenna */}
      <Part id="chip" boxes={[{ box: [3.1, 0.6, 2.75], at: [-0.95, TOP + 0.3, 0.2] }]}>
        <mesh material={M.module} position={[-1.5, TOP + 0.07, 0.2]}>
          <boxGeometry args={[4.2, 0.12, 2.95]} />
        </mesh>
        <RoundedBox args={[3.0, 0.42, 2.6]} radius={0.05} smoothness={2} material={M.shield} position={[-0.95, TOP + 0.34, 0.2]} />
        <Instanced items={pads} geo={cube} material={M.gold} />
      </Part>
      <Part id="antenna" boxes={[{ box: [1.1, 0.25, 2.8], at: [-3.05, TOP + 0.14, 0.2] }]}>
        {/* the meandering copper antenna on the module's end */}
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} material={M.gold} position={[-3.42 + i * 0.15, TOP + 0.135, 0.2]}>
            <boxGeometry args={[0.05, 0.01, 2.1]} />
          </mesh>
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} material={M.gold} position={[-3.345 + i * 0.15, TOP + 0.135, i % 2 ? 1.25 : -0.85]}>
            <boxGeometry args={[0.2, 0.01, 0.05]} />
          </mesh>
        ))}
      </Part>

      {/* camera module on a short ribbon cable */}
      <Part id="camera" boxes={[{ box: [1.5, 0.75, 2.2], at: [1.65, TOP + 0.36, -1.15] }]}>
        <mesh material={M.flex} position={[1.65, TOP + 0.03, -0.55]}>
          <boxGeometry args={[0.7, 0.03, 1.1]} />
        </mesh>
        <mesh material={M.plastic} position={[1.65, TOP + 0.08, -0.05]}>
          <boxGeometry args={[0.95, 0.14, 0.32]} />
        </mesh>
        <mesh material={M.plastic} position={[1.65, TOP + 0.18, -1.55]}>
          <boxGeometry args={[1.2, 0.34, 1.2]} />
        </mesh>
        <mesh material={M.steel} position={[1.65, TOP + 0.4, -1.55]}>
          <cylinderGeometry args={[0.46, 0.46, 0.12, 32]} />
        </mesh>
        <mesh material={M.plastic} position={[1.65, TOP + 0.52, -1.55]}>
          <cylinderGeometry args={[0.38, 0.4, 0.22, 32]} />
        </mesh>
        <mesh material={M.lens} position={[1.65, TOP + 0.64, -1.55]}>
          <sphereGeometry args={[0.26, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2.6]} />
        </mesh>
      </Part>

      {/* small screen */}
      <Part id="screen" boxes={[{ box: [3.1, 0.3, 1.95], at: [2.95, TOP + 0.15, 1.25] }]}>
        <mesh material={M.plastic} position={[2.95, TOP + 0.08, 1.25]}>
          <boxGeometry args={[3.0, 0.16, 1.85]} />
        </mesh>
        <mesh position={[2.95, TOP + 0.163, 1.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.6, 1.54]} />
          <meshBasicMaterial map={screenTex} toneMapped={false} />
        </mesh>
      </Part>

      {/* status light */}
      <Part id="led" boxes={[{ box: [0.6, 0.4, 0.6], at: [4.25, TOP + 0.12, -2.35] }]}>
        <mesh material={M.plastic} position={[4.25, TOP + 0.04, -2.35]}>
          <boxGeometry args={[0.36, 0.08, 0.24]} />
        </mesh>
        <mesh position={[4.25, TOP + 0.11, -2.35]}>
          <boxGeometry args={[0.2, 0.07, 0.16]} />
          <meshBasicMaterial ref={led} toneMapped={false} />
        </mesh>
      </Part>

      {/* USB-C port at the board's edge */}
      <Part id="usb" boxes={[{ box: [1.2, 0.6, 1.25], at: [4.75, TOP + 0.2, -0.65] }]}>
        <RoundedBox args={[0.85, 0.34, 1.0]} radius={0.14} smoothness={3} material={M.steel} position={[4.78, TOP + 0.17, -0.65]} />
        <RoundedBox args={[0.2, 0.16, 0.78]} radius={0.06} smoothness={2} material={M.plastic} position={[5.15, TOP + 0.17, -0.65]} />
      </Part>

      {/* two push buttons */}
      {[3.0, 3.65].map((x) => (
        <group key={x} position={[x, 0, -2.3]}>
          <mesh material={M.steel} position={[0, TOP + 0.08, 0]}>
            <boxGeometry args={[0.55, 0.16, 0.55]} />
          </mesh>
          <mesh material={M.plastic} position={[0, TOP + 0.2, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.12, 20]} />
          </mesh>
        </group>
      ))}

      {/* pin headers along both long edges */}
      <Part id="pins" boxes={[-2.95, 2.95].map((z) => ({ box: [9.6, 0.75, 0.5] as [number, number, number], at: [0, TOP + 0.3, z] as [number, number, number] }))}>
        {[-2.95, 2.95].map((z) => (
          <mesh key={z} material={M.plastic} position={[0, TOP + 0.13, z]}>
            <boxGeometry args={[9.45, 0.25, 0.26]} />
          </mesh>
        ))}
        <Instanced items={pins} geo={pinGeo} material={M.gold} />
      </Part>

      {/* small parts */}
      <Instanced items={smd.res} geo={cube} material={M.plastic} />
      <Instanced items={smd.cap} geo={cube} material={M.ceramic} />
      {/* the underside: a few parts and test pads, for when the board is turned over */}
      <group rotation={[Math.PI, 0, 0]}>
        <Instanced items={smd.cap.slice(0, 12)} geo={cube} material={M.ceramic} />
        <Instanced items={pads.slice(0, 10).map((p) => ({ ...p, p: [p.p[0] + 3.5, p.p[1] - 0.12, p.p[2] * 1.4] as [number, number, number] }))} geo={cube} material={M.gold} />
      </group>
      <mesh material={M.pcbEdge} position={[0, -0.081, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9.7, 6.3]} />
      </mesh>
    </group>
  )
}

/** Drag on the canvas turns the board (only while the demo is open). */
function useDragTurn(enabled: boolean) {
  const { gl } = useThree()
  const drag = useRef({ yaw: 0, pitch: 0 })
  useEffect(() => {
    if (!enabled) return
    const el = gl.domElement
    let last: { x: number; y: number; id: number } | null = null
    const down = (e: PointerEvent) => {
      if (last) return
      last = { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
    const move = (e: PointerEvent) => {
      if (!last || e.pointerId !== last.id) return
      drag.current.yaw += (e.clientX - last.x) * 0.009
      drag.current.pitch = THREE.MathUtils.clamp(drag.current.pitch + (e.clientY - last.y) * 0.006, -0.9, 0.9)
      last = { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
    const up = (e: PointerEvent) => {
      if (last && e.pointerId === last.id) last = null
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [enabled, gl])
  return drag
}

export default function FaceBoard() {
  const scene = useStore((s) => s.scene)
  const reduced = useStore((s) => s.reducedMotion)
  const open = scene === 'face-demo'
  const drag = useDragTurn(open)
  const spin = useRef<THREE.Group>(null)
  const cur = useRef({ yaw: 0, pitch: 0 })
  const { camera } = useThree()
  const right = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => {
    if (!open) {
      drag.current.yaw = drag.current.pitch = 0
      useDemo.setState({ turn: 0, part: null })
    }
  }, [open, drag])

  useFrame((_, dt) => {
    if (!spin.current) return
    const st = useDemo.getState()
    // A slow drift keeps it alive; turning and dragging ease into place.
    const sway = reduced ? 0 : Math.sin(clock.t * 0.35) * 0.07
    // A three-quarter view by default, so the parts' height shows.
    const wantYaw = st.turn + drag.current.yaw + sway - 0.32
    const wantPitch = drag.current.pitch + (reduced ? 0 : Math.sin(clock.t * 0.27) * 0.025)
    const k = reduced ? 1 : 1 - Math.exp(-dt * 6)
    cur.current.yaw += (wantYaw - cur.current.yaw) * k
    cur.current.pitch += (wantPitch - cur.current.pitch) * k
    right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    spin.current.quaternion
      .setFromAxisAngle(UP, cur.current.yaw)
      .multiply(new THREE.Quaternion().setFromAxisAngle(right, cur.current.pitch))
      .multiply(BOARD.quat)
  })

  return (
    <group position={BOARD.center}>
      <group ref={spin} scale={BOARD.scale}>
        <BoardModel />
      </group>
    </group>
  )
}
