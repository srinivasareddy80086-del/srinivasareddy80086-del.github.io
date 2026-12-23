// The spacecraft, its free-flight controls, autopilot, and the chase camera.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useStore, type SceneId } from '../store.ts'
import { stick, useLookAndZoom, view } from './input.ts'
import { BLACK_HOLE, BOARD, BODIES, CAM_BACK, CITY, cityWorld, SKILLS_CENTER, SKILLS_NORMAL, stationPosition, CAM_LOOK, CAM_UP, clock, ERUPTION, GIANT, MOONS, moonPosition, obstacles, SPAWN, SPAWN_LOOK, SUN_POS, RING_NORMAL } from './layout.ts'
import { glowTexture } from './shaders.ts'
import { FIELD } from './Skills.tsx'
import { doorSound, setEngine } from './audio.ts'

/* ---------------- shared flight state (mutable, read by HUD and camera) ---------------- */

export const flight = {
  pos: SPAWN.clone(),
  vel: new THREE.Vector3(),
  quat: new THREE.Quaternion(),
  yaw: 0,
  pitch: 0,
  speed: 0,
  /** Turn rates, eased so turns start and stop softly */
  yawRate: 0,
  pitchRate: 0,
  bank: 0,
  thrust: 0,
  reveal: 0,
  returnHome: false,
  /** true once the visitor has used any flight control */
  touched: false,
}

const UP = new THREE.Vector3(0, 1, 0)
const FWD = new THREE.Vector3(0, 0, -1)

/** Critically damped spring (no overshoot), the same at any frame rate. */
function smoothDamp(cur: THREE.Vector3, target: THREE.Vector3, vel: THREE.Vector3, time: number, dt: number) {
  const omega = 2 / Math.max(time, 1e-4)
  const x = omega * dt
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const change = _sd.copy(cur).sub(target)
  const temp = _sd2.copy(vel).addScaledVector(change, omega).multiplyScalar(dt)
  vel.addScaledVector(temp, -omega).multiplyScalar(e)
  cur.copy(target).add(change.add(temp).multiplyScalar(e))
}
const _sd = new THREE.Vector3()
const _sd2 = new THREE.Vector3()

function setYawPitchFromDir(dir: THREE.Vector3) {
  flight.yaw = Math.atan2(-dir.x, -dir.z)
  flight.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1))
}
{
  const d = SPAWN_LOOK.clone().sub(SPAWN).normalize()
  setYawPitchFromDir(d)
  flight.quat.setFromEuler(new THREE.Euler(flight.pitch, flight.yaw, 0, 'YXZ'))
}

/* ---------------- destinations ---------------- */

interface Pose {
  anchor: THREE.Vector3
  pos: THREE.Vector3
  look: THREE.Vector3
}

const tmp = new THREE.Vector3()
const tmp2 = new THREE.Vector3()

/** Direction from a body toward a nicely lit viewpoint, biased toward where the ship is. */
function litApproach(center: THREE.Vector3, from: THREE.Vector3) {
  const toShip = tmp.copy(from).sub(center).normalize()
  const toSun = tmp2.copy(SUN_POS).sub(center).normalize()
  return toShip.multiplyScalar(0.6).add(toSun.multiplyScalar(0.4)).normalize().clone()
}

function makeTarget(scene: SceneId, moon: string | null, from: THREE.Vector3): ((t: number) => Pose) | null {
  if (scene === 'experience' && moon) {
    const m = MOONS.find((x) => x.id === moon)
    if (!m) return null
    return (t) => {
      const c = moonPosition(m, t)
      const out = c.clone().sub(GIANT.pos).normalize()
      const toSun = SUN_POS.clone().sub(c).normalize()
      const dir = out.multiplyScalar(0.35).add(toSun.multiplyScalar(0.65)).normalize()
      const side = new THREE.Vector3().crossVectors(dir, RING_NORMAL).normalize()
      return {
        anchor: c,
        pos: c.clone().addScaledVector(dir, m.radius * 4.2).addScaledVector(side, m.radius * 1.6).addScaledVector(RING_NORMAL, m.radius * 0.9),
        look: c.clone(),
      }
    }
  }
  if (scene === 'experience') {
    // Slow orbit outside the rings, on the day side.
    const start = litApproach(GIANT.pos, from)
    const tilt = GIANT.tilt.clone().invert()
    const local = start.clone().applyQuaternion(tilt)
    const a0 = Math.atan2(local.z, local.x)
    const t0 = clock.t
    return (t) => {
      const a = a0 + (t - t0) * 0.006
      const D = GIANT.radius * 4.4
      const p = new THREE.Vector3(Math.cos(a) * D, D * 0.32, Math.sin(a) * D).applyQuaternion(GIANT.tilt).add(GIANT.pos)
      return { anchor: GIANT.pos, pos: p, look: GIANT.pos.clone().addScaledVector(RING_NORMAL, -GIANT.radius * 0.35) }
    }
  }
  if (scene === 'agent-city') {
    // Hover above the night-side city, looking across the towers toward the horizon.
    const back = cityWorld(-11, 13, 7.5)
    const look = cityWorld(1, -2, 0.5)
    return () => ({ anchor: CITY.body.pos, pos: back, look })
  }
  if (scene === 'education') {
    const b = BODIES.find((x) => x.id === 'education')!
    return (t) => {
      const st = stationPosition(t)
      const out = st.clone().sub(b.pos).normalize()
      const side = new THREE.Vector3().crossVectors(out, UP).normalize()
      // beside and a little above the station, looking past it down to the lit planet
      return { anchor: st, pos: st.clone().addScaledVector(out, 10).addScaledVector(side, 24).addScaledVector(UP, 6), look: st.clone().addScaledVector(out, -10) }
    }
  }
  if (scene === 'skills') {
    // The camera stands back just enough for the whole field, names included, to fit the free space.
    // The chase camera rides above the ship and looks a little down past it (CAM_UP + dock lift against CAM_LOOK),
    // so the ship aims that much higher for the camera's line of sight to meet the field's center.
    const tilt = (CAM_UP + 3.2 - CAM_LOOK.y) / (CAM_BACK + 2 - CAM_LOOK.z)
    return () => {
      const d = skillsDistance()
      return { anchor: SKILLS_CENTER, pos: SKILLS_CENTER.clone().addScaledVector(SKILLS_NORMAL, d), look: SKILLS_CENTER.clone().addScaledVector(UP, tilt * d) }
    }
  }
  if (scene === 'face-demo') {
    // Like Skills: the ship parks in front of the board, which fills the space the panel leaves free.
    const tilt = (CAM_UP + 3.2 - CAM_LOOK.y) / (CAM_BACK + 2 - CAM_LOOK.z)
    return () => {
      const d = boardDistance()
      return { anchor: BOARD.center, pos: BOARD.center.clone().addScaledVector(BOARD.normal, d), look: BOARD.center.clone().addScaledVector(UP, tilt * d) }
    }
  }
  if (scene === 'contact') {
    const bh = BLACK_HOLE
    const toward = from.clone().sub(bh.pos).normalize()
    // just above the disk plane, so the lensed far side of the disk arcs over the hole
    const inPlane = toward.addScaledVector(bh.diskN, -toward.dot(bh.diskN)).normalize()
    const pos = bh.pos.clone().addScaledVector(inPlane, bh.rs * 26).addScaledVector(bh.diskN, bh.rs * 3.2)
    return () => ({ anchor: bh.pos, pos, look: bh.pos.clone().addScaledVector(bh.diskN, bh.rs * 2.2) })
  }
  const body = BODIES.find((b) => b.id === scene)
  if (body) {
    const dir = litApproach(body.pos, from)
    const pos = body.pos.clone().addScaledVector(dir, body.radius * 3.4).addScaledVector(UP, body.radius * 0.5)
    return () => ({ anchor: body.pos, pos, look: body.pos })
  }
  return null
}

/** Pixels per constellation unit that fit the field in the free space: at most 2.25 (19 px rows). */
export function skillsScale() {
  const a = freeArea
  const fw = Math.max(200, a.right - a.left - 24), fh = Math.max(200, a.bottom - a.top - 16)
  return Math.min(2.25, fh / (FIELD.maxY - FIELD.minY), (fw - FIELD.labelPx) / (FIELD.maxX - FIELD.minX))
}
/** Distance from the board at which it fills most of the free space (the chase camera sits about 18 units behind the ship). */
function boardDistance() {
  const a = freeArea
  const fw = Math.max(200, a.right - a.left), fh = Math.max(160, a.bottom - a.top)
  const k = 2 * Math.tan(THREE.MathUtils.degToRad(27.5))
  const D = Math.max((BOARD.width * a.h) / (k * 0.86 * fw), (BOARD.depth * a.h) / (k * 0.7 * fh))
  return Math.max(BOARD.width * 0.75, D - (CAM_BACK + 2))
}
function skillsDistance() {
  return freeArea.h / (2 * Math.tan(THREE.MathUtils.degToRad(27.5)) * skillsScale())
}

function homePose(): Pose {
  return { anchor: SPAWN.clone(), pos: SPAWN.clone(), look: SPAWN_LOOK.clone() }
}

/* ---------------- framing ---------------- */

const visibleRect = (sel: string) => {
  const el = document.querySelector(sel)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' ? r : null
}
/** View offset (px) that centers the subject in the space the HUD leaves free. */
/** The part of the screen the HUD leaves free, from the last framing pass (px). */
export const freeArea = { left: 0, top: 0, right: 1, bottom: 1, w: 1, h: 1 }
function freeSpaceOffset(w: number, h: number, scene: SceneId) {
  let left = 0, right = w, top = 0, bottom = h
  const menu = visibleRect('.hud-menu')
  const panel = visibleRect('.hud-panel:not(.is-closed)')
  const id = visibleRect('.hud-id')
  const sheet = panel && panel.bottom > h - 120 && panel.left < 20
  // At Skills a closed menu (just its button) sits above the field instead of beside it.
  const menuButtonOnly = scene === 'skills' && !!menu && menu.height < 80
  if (menu && !menuButtonOnly) {
    // A side menu (wide screens) or a bar along the bottom (phones).
    if (menu.left < w * 0.3 && menu.width < w * 0.5) left = Math.max(left, menu.right)
    else bottom = Math.min(bottom, menu.top)
  }
  if (panel) {
    if (sheet) bottom = Math.min(bottom, panel.top)
    else right = Math.min(right, panel.left)
  }
  if (id && (sheet || w / h < 1)) top = Math.max(top, id.bottom)
  // The skills field is wide and tall: keep it below the name box and the closed menu button too.
  if (scene === 'skills' && !sheet) {
    if (id) top = Math.max(top, id.bottom + 6)
    // Group names are drawn above their star, so the top row needs room below the closed menu button.
    if (menu && menu.height < 80 && menu.left < w * 0.3) top = Math.max(top, menu.bottom + 40)
  }
  Object.assign(freeArea, { left, top, right, bottom, w, h })
  // Never squeeze the view to a sliver.
  if (right - left < w * 0.35) right = left + w * 0.35
  if (bottom - top < h * 0.3) top = bottom - h * 0.3
  return new THREE.Vector2(w / 2 - (left + right) / 2, h / 2 - (top + bottom) / 2)
}

/* ---------------- input ---------------- */

const keys = new Set<string>()
const FLIGHT_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyF', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']

function useFlightInput(enabled: boolean) {
  const drag = useRef({ active: false, x: 0, y: 0, dx: 0, dy: 0 })
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    if (!enabled) return
    const isTyping = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    }
    const down = (e: KeyboardEvent) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (FLIGHT_KEYS.includes(e.code)) {
        // Arrow keys move focus/scroll elsewhere; claim them only when focus is not in a control.
        const t = e.target as HTMLElement | null
        if (t && t !== document.body && t.closest('button, a, [role="dialog"], select, input')) return
        keys.add(e.code)
        e.preventDefault()
      }
    }
    const up = (e: KeyboardEvent) => keys.delete(e.code)
    const blur = () => keys.clear()
    const el = gl.domElement
    const pd = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      drag.current = { active: true, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
    }
    const pm = (e: PointerEvent) => {
      const d = drag.current
      if (!d.active) return
      d.dx = e.clientX - d.x
      d.dy = e.clientY - d.y
    }
    const pu = () => {
      drag.current.active = false
      drag.current.dx = drag.current.dy = 0
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    el.addEventListener('pointerdown', pd)
    window.addEventListener('pointermove', pm)
    window.addEventListener('pointerup', pu)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      el.removeEventListener('pointerdown', pd)
      window.removeEventListener('pointermove', pm)
      window.removeEventListener('pointerup', pu)
      keys.clear()
    }
  }, [enabled, gl])
  return drag
}

/* ---------------- the model ---------------- */

function ShipModel({ thrustRef }: { thrustRef: React.MutableRefObject<number> }) {
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b9c0c9', metalness: 0.55, roughness: 0.4, envMapIntensity: 1.8 }), [])
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3a4049', metalness: 0.5, roughness: 0.5, envMapIntensity: 1.5 }), [])
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0d1722', metalness: 0.9, roughness: 0.12 }), [])
  const glowTex = useMemo(glowTexture, [])
  const flame = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.05, 0.7), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  )
  useEffect(() => () => [metal, dark, glass, glowTex, flame].forEach((m) => m.dispose()), [metal, dark, glass, glowTex, flame])

  const body = useMemo(() => {
    const pts = [
      [0, -2.2], [0.18, -2.0], [0.42, -1.4], [0.6, -0.5], [0.66, 0.6], [0.6, 1.4], [0.5, 1.7], [0, 1.7],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    const g = new THREE.LatheGeometry(pts, 24)
    g.rotateX(Math.PI / 2) // nose toward -Z
    return g
  }, [])
  const wing = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(2.1, 0.9)
    s.lineTo(2.2, 1.35)
    s.lineTo(0, 1.2)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 })
    g.rotateX(Math.PI / 2)
    g.translate(0.35, 0.02, -0.2)
    return g
  }, [])
  const fin = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(0.95, 0.35)
    s.lineTo(0.95, 0.75)
    s.lineTo(0, 0.6)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false })
    g.rotateZ(Math.PI / 2)
    g.rotateY(Math.PI / 2)
    g.translate(-0.025, 0.45, 0.85)
    return g
  }, [])
  useEffect(() => () => [body, wing, fin].forEach((g) => g.dispose()), [body, wing, fin])

  const flames = useRef<THREE.Group>(null)
  const sprites = useRef<THREE.Sprite[]>([])
  useFrame(() => {
    const th = thrustRef.current
    const f = 0.35 + th * 1.3 + Math.sin(clock.t * 40) * 0.04
    if (flames.current) flames.current.children.forEach((c) => c.scale.set(1, 1, f))
    flame.opacity = 0.55 + th * 0.4
    sprites.current.forEach((s) => s && s.scale.setScalar(0.5 + th * 0.7))
  })

  return (
    <group>
      <mesh geometry={body} material={metal} />
      <mesh geometry={wing} material={metal} />
      <mesh geometry={wing} material={metal} scale={[-1, 1, 1]} />
      <mesh geometry={fin} material={dark} />
      <mesh material={glass} position={[0, 0.38, -0.75]} scale={[0.36, 0.22, 0.8]}>
        <sphereGeometry args={[1, 24, 16]} />
      </mesh>
      {[-0.95, 0.95].map((x) => (
        <group key={x} position={[x, -0.05, 0.6]}>
          <mesh material={dark} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.22, 0.26, 1.5, 16]} />
          </mesh>
        </group>
      ))}
      <group ref={flames}>
        {[-0.95, 0.95].map((x) => (
          <group key={x} position={[x, -0.05, 1.35]}>
            <mesh material={flame} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.45]}>
              <coneGeometry args={[0.16, 0.9, 12, 1, true]} />
            </mesh>
          </group>
        ))}
      </group>
      {[-0.95, 0.95].map((x, i) => (
        <sprite key={x} ref={(s) => { if (s) sprites.current[i] = s }} position={[x, -0.05, 1.45]} scale={1}>
          <spriteMaterial map={glowTex} color={[1.2, 0.85, 0.5]} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
        </sprite>
      ))}
    </group>
  )
}

/* ---------------- controller ---------------- */

const CRUISE = 110
const BOOST = 240
const AUTO_MAX = 300
const AUTO_ACCEL = 110
const AUTO_DECEL = 75

export default function Ship() {
  const { camera, size } = useThree()
  const scene = useStore((s) => s.scene)
  const moon = useStore((s) => s.moon)
  const opened = scene !== 'eruption' && scene !== 'mission'
  // Mouse drag steers; touch drag looks around and pinch zooms (input.ts). Both work on hybrid devices.
  // At the face detection board, dragging turns the board instead (FaceBoard.tsx); keys still fly away.
  const steer = opened && scene !== 'face-demo'
  const drag = useFlightInput(steer)
  useLookAndZoom(useThree((s) => s.gl).domElement, steer)
  const group = useRef<THREE.Group>(null)
  const bankGroup = useRef<THREE.Group>(null)
  const thrustRef = useRef(0)
  const target = useRef<((t: number) => Pose) | null>(null)
  const dockedRef = useRef(false)
  const camLook = useRef(new THREE.Vector3())
  const firstFrame = useRef(true)
  const offX = useRef(0)
  const offY = useRef(0)
  const frameWant = useRef(new THREE.Vector2())
  const frameAt = useRef(0)
  // Camera offset and look point relative to the ship, each eased with a spring.
  const camOff = useRef(new THREE.Vector3())
  const camOffVel = useRef(new THREE.Vector3())
  const lookOff = useRef(new THREE.Vector3())
  const lookOffVel = useRef(new THREE.Vector3())
  // 0 = flying, 1 = docked: the camera rises a little so the ship sits low and the destination is in view.
  const dockLift = useRef(0)
  const targetSince = useRef(0)
  // 0 = looking at the eruption, 1 = normal chase view
  const eruptBlend = useRef(['eruption', 'mission'].includes(useStore.getState().scene) ? 0 : 1)

  // Pick a new autopilot target whenever the destination changes.
  useEffect(() => {
    const st = useStore.getState()
    target.current = makeTarget(scene, moon, flight.pos)
    targetSince.current = performance.now()
    dockedRef.current = false
    if (target.current) flight.returnHome = false
    // Direct links, Back/Forward and reduced motion arrive instantly instead of flying.
    if (target.current && (st.instant || st.reducedMotion)) {
      const p = target.current(clock.t)
      flight.pos.copy(p.pos)
      flight.vel.set(0, 0, 0)
      const d = p.look.clone().sub(p.pos).normalize()
      setYawPitchFromDir(d)
      flight.quat.setFromEuler(new THREE.Euler(flight.pitch, flight.yaw, 0, 'YXZ'))
      firstFrame.current = true
      st.clearInstant()
    }
  }, [scene, moon])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const st = useStore.getState()
    const t = clock.t

    // Flight keys take over from autopilot: you are always free to fly.
    const d = drag.current
    const stickOn = stick.active && Math.hypot(stick.x, stick.y) > 0.2
    const anyKey = keys.size > 0 || (d.active && Math.hypot(d.dx, d.dy) > 6) || stickOn
    if (anyKey && st.scene !== 'eruption' && st.scene !== 'mission') {
      flight.touched = true
      if (target.current || flight.returnHome) {
        target.current = null
        flight.returnHome = false
        if (st.scene !== 'explore') st.go('explore')
      }
    }

    // Wandered too far: bring the visitor back gently.
    if (!target.current && !flight.returnHome && flight.pos.length() > 3200) {
      flight.returnHome = true
      st.setToast('Bringing you back toward the system')
      setTimeout(() => useStore.getState().setToast(null), 3500)
    }

    const pose = target.current ? target.current(t) : flight.returnHome ? homePose() : null
    let thrust = 0

    const opening = st.scene === 'eruption' || st.scene === 'mission'
    if (opening) {
      flight.vel.set(0, 0, 0)
      flight.speed = 0
    } else if (pose) {
      // Autopilot: accelerate gently, brake on approach, slide around bodies.
      const toTarget = tmp.copy(pose.pos).sub(flight.pos)
      const dist = toTarget.length()
      const want = Math.min(AUTO_MAX, Math.sqrt(2 * AUTO_DECEL * dist), dist * 2.2)
      const desired = toTarget.normalize().multiplyScalar(want)
      // carry the anchor's motion so we keep station on orbiting moons
      if (target.current) {
        const ahead = target.current(t + 0.25).pos.clone()
        desired.addScaledVector(ahead.sub(pose.pos), 4 * Math.min(1, 40 / Math.max(dist, 1)))
      }
      for (const o of obstacles(t)) {
        const away = tmp2.copy(flight.pos).sub(o.pos)
        const dd = away.length()
        // the destination body itself may be approached closely
        const zone = o.pos.distanceToSquared(pose.anchor) < 1 ? o.radius * 1.12 : o.radius * 1.9
        if (dd < zone && dd > 0.001) desired.addScaledVector(away.normalize(), (1 - dd / zone) * want * 0.9)
      }
      const dv = desired.sub(flight.vel)
      const accel = dv.dot(flight.vel) < 0 ? AUTO_DECEL * 1.6 : AUTO_ACCEL
      // Ease into the acceleration over the first second and a half, so departures never jerk.
      const ramp = THREE.MathUtils.smoothstep((performance.now() - targetSince.current) / 1000, 0, 1.5)
      const maxDv = accel * dt * (0.25 + 0.75 * ramp)
      if (dv.length() > maxDv) dv.setLength(maxDv)
      flight.vel.add(dv)
      flight.pos.addScaledVector(flight.vel, dt)
      flight.speed = flight.vel.length()
      thrust = THREE.MathUtils.clamp(flight.speed / AUTO_MAX + (dist > 30 ? 0.2 : 0), 0, 1)

      // Face the direction of travel, then the destination as we slow down.
      const moveDir = flight.vel.lengthSq() > 1 ? flight.vel.clone().normalize() : null
      const lookDir = pose.look.clone().sub(flight.pos).normalize()
      const k = moveDir ? THREE.MathUtils.smoothstep(flight.speed, 8, 60) : 0
      const face = moveDir ? lookDir.lerp(moveDir, k).normalize() : lookDir
      const prevYaw = flight.yaw
      const targetYaw = Math.atan2(-face.x, -face.z)
      let dy = targetYaw - flight.yaw
      dy = Math.atan2(Math.sin(dy), Math.cos(dy))
      const turn = 1 - Math.exp(-dt * 2.2)
      flight.yaw += dy * turn
      flight.pitch += (Math.asin(THREE.MathUtils.clamp(face.y, -1, 1)) - flight.pitch) * turn
      flight.bank = THREE.MathUtils.lerp(flight.bank, THREE.MathUtils.clamp(((flight.yaw - prevYaw) / Math.max(dt, 1e-3)) * 0.5, -0.5, 0.5), 1 - Math.exp(-dt * 3))

      const arrived = dist < 4 && flight.speed < 25
      if (arrived && !dockedRef.current) {
        dockedRef.current = true
        if (flight.returnHome) flight.returnHome = false
        else {
          st.setDocked(true)
          doorSound()
        }
      }
    } else {
      // Free flight: W/S or Up/Down for speed, A/D or Left/Right to turn, R/F to climb or dive, Shift to boost, drag to steer.
      // The on-screen joystick cruises forward while held; its direction steers.
      const fwd = keys.has('KeyW') || keys.has('ArrowUp') || stickOn
      const back = keys.has('KeyS') || keys.has('ArrowDown')
      const boost = keys.has('ShiftLeft') || keys.has('ShiftRight')
      let yawIn = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
      let pitchIn = (keys.has('KeyR') ? 1 : 0) - (keys.has('KeyF') ? 1 : 0)
      if (d.active) {
        yawIn += THREE.MathUtils.clamp(-d.dx / (size.width * 0.25), -1, 1)
        pitchIn += THREE.MathUtils.clamp(-d.dy / (size.height * 0.25), -1, 1)
      }
      if (stickOn) {
        yawIn -= stick.x
        pitchIn -= stick.y
      }
      yawIn = THREE.MathUtils.clamp(yawIn, -1, 1)
      pitchIn = THREE.MathUtils.clamp(pitchIn, -1, 1)

      const maxS = boost ? BOOST : CRUISE
      if (fwd) flight.speed = Math.min(maxS, flight.speed + (boost ? 70 : 40) * dt)
      else if (back) flight.speed = Math.max(0, flight.speed - 70 * dt)
      else flight.speed *= Math.exp(-dt * 0.25) // coast to a gentle stop
      if (flight.speed > maxS) flight.speed = THREE.MathUtils.lerp(flight.speed, maxS, 1 - Math.exp(-dt * 1.5))
      thrust = fwd ? (boost ? 1 : 0.65) : flight.speed / BOOST * 0.4

      // Turn rates ease in and out instead of snapping to full speed.
      const ease = 1 - Math.exp(-dt * 3.5)
      flight.yawRate += (yawIn * 1.0 - flight.yawRate) * ease
      flight.pitchRate += (pitchIn * 0.8 - flight.pitchRate) * ease
      const prevYaw = flight.yaw
      flight.yaw += flight.yawRate * dt
      flight.pitch = THREE.MathUtils.clamp(flight.pitch + flight.pitchRate * dt, -1.2, 1.2)
      flight.bank = THREE.MathUtils.lerp(flight.bank, THREE.MathUtils.clamp(((flight.yaw - prevYaw) / Math.max(dt, 1e-3)) * 0.55, -0.55, 0.55), 1 - Math.exp(-dt * 3))

      const forward = FWD.clone().applyEuler(new THREE.Euler(flight.pitch, flight.yaw, 0, 'YXZ'))
      flight.vel.lerp(forward.multiplyScalar(flight.speed), 1 - Math.exp(-dt * 3))
      flight.pos.addScaledVector(flight.vel, dt)
    }

    // Never crash: slide along any body we touch.
    for (const o of obstacles(t)) {
      const away = tmp2.copy(flight.pos).sub(o.pos)
      const dd = away.length()
      if (dd < o.radius) {
        flight.pos.copy(o.pos).addScaledVector(away.normalize(), o.radius)
        const vn = flight.vel.dot(away)
        if (vn < 0) flight.vel.addScaledVector(away, -vn)
      }
    }

    flight.quat.setFromEuler(new THREE.Euler(flight.pitch, flight.yaw, 0, 'YXZ'))
    thrustRef.current = THREE.MathUtils.lerp(thrustRef.current, thrust, 1 - Math.exp(-dt * 4))
    setEngine(opening ? 0 : thrustRef.current)

    // Ship reveal after the eruption.
    const revealTarget = opening ? 0 : 1
    flight.reveal = st.reducedMotion ? revealTarget : THREE.MathUtils.lerp(flight.reveal, revealTarget, 1 - Math.exp(-dt * 2.2))
    if (group.current) {
      group.current.position.copy(flight.pos)
      group.current.quaternion.copy(flight.quat)
      group.current.scale.setScalar(Math.max(flight.reveal, 0.0001))
      group.current.visible = flight.reveal > 0.01
    }
    if (bankGroup.current) bankGroup.current.rotation.z = flight.bank

    // Chase camera
    const cam = camera as THREE.PerspectiveCamera
    // A look (touch drag) turns the view around the ship; it drifts back once the ship is under way.
    view.yaw = Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw))
    if (performance.now() - view.lastInput > 3500 && (flight.speed > 12 || opening)) {
      const k = 1 - Math.exp(-dt * 1.4)
      view.yaw -= view.yaw * k
      view.pitch -= view.pitch * k
    }
    const zoom = opening ? 1 : view.zoom
    const camPitch = THREE.MathUtils.clamp(flight.pitch * 0.85 + view.pitch, -1.35, 1.35)
    const yawQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(camPitch, flight.yaw + view.yaw, 0, 'YXZ'))
    const wantLift = !opening && st.docked && st.scene !== 'explore' ? 1 : 0
    dockLift.current += (wantLift - dockLift.current) * (st.reducedMotion ? 1 : 1 - Math.exp(-dt * 1.2))
    const lift = THREE.MathUtils.smoothstep(dockLift.current, 0, 1)
    const back = new THREE.Vector3(0, (CAM_UP + lift * 3.2) * zoom, (CAM_BACK + lift * 2 + Math.min(flight.speed, BOOST) * 0.02) * zoom).applyQuaternion(yawQ)
    // Fall back a little at speed, for a sense of pace, without losing the ship.
    back.addScaledVector(flight.vel, -0.05)
    const chaseLookOff = CAM_LOOK.clone().applyQuaternion(yawQ)
    if (!opening) eruptBlend.current = st.reducedMotion ? 1 : Math.min(1, eruptBlend.current + dt / 2.6)
    const eb = THREE.MathUtils.smootherstep(eruptBlend.current, 0, 1)
    if (firstFrame.current) {
      camOff.current.copy(back)
      camOffVel.current.set(0, 0, 0)
      lookOff.current.copy(chaseLookOff)
      lookOffVel.current.set(0, 0, 0)
      firstFrame.current = false
    } else {
      smoothDamp(camOff.current, back, camOffVel.current, opening ? 1.6 : 0.32, dt)
      smoothDamp(lookOff.current, chaseLookOff, lookOffVel.current, 0.22, dt)
    }
    cam.position.copy(flight.pos).add(camOff.current)
    const chaseLook = flight.pos.clone().add(lookOff.current)
    camLook.current.copy(eb >= 1 ? chaseLook : ERUPTION.center.clone().lerp(chaseLook, eb))
    cam.up.copy(UP)
    cam.lookAt(camLook.current)
    // Frame the subject in the middle of the space the HUD leaves free: right of the menu, left of a
    // side panel, above a bottom sheet. The opening keeps its fixed framing (the name is laid out for it).
    const portrait = size.width / size.height < 0.8
    if (opening) {
      frameWant.current.set(0, portrait ? size.height * 0.17 : 0)
    } else if (performance.now() - frameAt.current > 250) {
      frameAt.current = performance.now()
      frameWant.current.copy(freeSpaceOffset(size.width, size.height, st.scene))
    }
    const kf = st.reducedMotion || firstFrame.current ? 1 : 1 - Math.exp(-dt * 2.5)
    offX.current += (frameWant.current.x - offX.current) * kf
    offY.current += (frameWant.current.y - offY.current) * kf
    const ox = Math.round(offX.current)
    const oy = Math.round(offY.current)
    if ((cam.view?.offsetY ?? 0) !== oy || (cam.view?.offsetX ?? 0) !== ox || ((oy || ox) && cam.view?.fullWidth !== size.width)) {
      if (oy || ox) cam.setViewOffset(size.width, size.height, ox, oy, size.width, size.height)
      else cam.clearViewOffset()
    }
    const fov = 55 + Math.min(flight.speed / BOOST, 1) * 7
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = THREE.MathUtils.lerp(cam.fov, fov, 1 - Math.exp(-dt * 2))
      cam.updateProjectionMatrix()
    }
  })

  return (
    <group ref={group}>
      <group ref={bankGroup}>
        <ShipModel thrustRef={thrustRef} />
      </group>
    </group>
  )
}

if (import.meta.env.DEV) (window as unknown as { __flight: typeof flight }).__flight = flight
