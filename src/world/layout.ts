// Where everything is in the star system, and shared world time.
import * as THREE from 'three'
import type { DestinationId, ExperienceId } from '../content/portfolio.ts'
import type { PlanetLook } from './shaders.ts'

/** World time in seconds. Slowed when reduced motion is on. */
export const clock = { t: 0, speed: 1 }

export const SUN_POS = new THREE.Vector3(0, 0, 0)
export const SUN_RADIUS = 55

export const SPAWN = new THREE.Vector3(0, 22, 560)
export const SPAWN_LOOK = new THREE.Vector3(170, 10, -120)

/** Chase camera offsets, in the ship's yaw/pitch frame. */
export const CAM_UP = 4
export const CAM_BACK = 16
export const CAM_LOOK = new THREE.Vector3(0, 3, -30)

/** The opening shot: the camera behind the parked ship, tilted up toward empty sky. */
export const ERUPTION = (() => {
  const dir = SPAWN_LOOK.clone().sub(SPAWN).normalize()
  const yaw = Math.atan2(-dir.x, -dir.z)
  const pitch = Math.asin(dir.y)
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * 0.85, yaw, 0, 'YXZ'))
  const cam = SPAWN.clone().add(new THREE.Vector3(0, CAM_UP, CAM_BACK).applyQuaternion(q))
  const up = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * 0.85 + 0.62, yaw - 0.12, 0, 'YXZ'))
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(up)
  const distance = 60
  const center = cam.clone().addScaledVector(forward, distance)
  const dummy = new THREE.PerspectiveCamera()
  dummy.position.copy(cam)
  dummy.lookAt(center)
  return { cam, center, quat: dummy.quaternion.clone(), distance }
})()

export const GIANT = {
  pos: new THREE.Vector3(640, 30, -260),
  radius: 80,
  tilt: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0, 0.18)),
  ringIn: 80 * 1.45,
  ringOut: 80 * 2.45,
}
export const RING_NORMAL = new THREE.Vector3(0, 1, 0).applyQuaternion(GIANT.tilt)

export interface MoonDef {
  id: ExperienceId
  orbit: number
  radius: number
  period: number
  phase: number
  incline: number
  look: PlanetLook
}

// One moon per employer. Natural rock and ice colors.
export const MOONS: MoonDef[] = [
  {
    id: 'liberty-mutual',
    orbit: 265,
    radius: 14,
    period: 120,
    phase: 0.9,
    incline: 0.05,
    look: { low: '#5d6670', mid: '#8a929b', high: '#b9bec4', craters: 0.55, bump: 0.05, seed: 1.3, scale: 2.4 },
  },
  {
    id: 'kireeti',
    orbit: 340,
    radius: 12,
    period: 170,
    phase: 2.6,
    incline: -0.07,
    look: { low: '#6b5640', mid: '#a68a66', high: '#cbb595', craters: 0.45, bump: 0.05, seed: 4.1, scale: 2.0 },
  },
  {
    id: 'bajaj',
    orbit: 425,
    radius: 15,
    period: 240,
    phase: 4.4,
    incline: 0.09,
    look: { low: '#8fa0ad', mid: '#c9d3da', high: '#eef2f5', craters: 0.3, bump: 0.035, seed: 7.7, scale: 3.0, atmo: '#9cc4e6', atmoAmount: 0.15 },
  },
]

const _q = new THREE.Quaternion()
const _axis = new THREE.Vector3(1, 0, 0)
export function moonPosition(m: MoonDef, t: number, out = new THREE.Vector3()) {
  const a = m.phase + (t / m.period) * Math.PI * 2
  out.set(Math.cos(a) * m.orbit, 0, Math.sin(a) * m.orbit)
  out.applyQuaternion(_q.setFromAxisAngle(_axis, m.incline))
  out.applyQuaternion(GIANT.tilt)
  return out.add(GIANT.pos)
}

export interface BodyDef {
  id: DestinationId
  label: string
  pos: THREE.Vector3
  radius: number
  look: PlanetLook
  spin: number
  kind: 'planet' | 'chip'
}

export const BODIES: BodyDef[] = [
  {
    id: 'agent-city',
    label: 'Agent city',
    pos: new THREE.Vector3(-330, -25, -470),
    radius: 46,
    spin: 0, // the city stays on the night side
    kind: 'planet',
    look: {
      low: '#6e5536', mid: '#a1835c', high: '#cdb78f', ocean: 0.42, oceanColor: '#0c2236',
      clouds: 0.3, atmo: '#7fa6cf', atmoAmount: 0.5, cityLights: 0, bump: 0.03, seed: 2.2, scale: 2.0,
    },
  },
  {
    id: 'chip-moon',
    label: 'Chip moon',
    pos: new THREE.Vector3(-170, 75, 300),
    radius: 16,
    spin: 0.05,
    kind: 'chip',
    look: { low: '#4a4e55', mid: '#757a82', high: '#a3a7ad' },
  },
  {
    id: 'education',
    label: 'Education',
    pos: new THREE.Vector3(-460, 20, 160),
    radius: 40,
    spin: 0.035,
    kind: 'planet',
    look: {
      low: '#4b5a3a', mid: '#7f7457', high: '#d9dcdc', ocean: 0.56, oceanColor: '#0b2f55',
      clouds: 0.7, atmo: '#6aa2e0', atmoAmount: 0.7, bump: 0.025, seed: 5.5, scale: 1.8,
    },
  },
]
export const bodyById = (id: string) => BODIES.find((b) => b.id === id)

/* ---------- Face detection demo: an illustrative board floating beside the chip moon ---------- */
export const BOARD = (() => {
  const chip = bodyById('chip-moon')!
  const up = new THREE.Vector3(0, 1, 0)
  const toSun = SUN_POS.clone().sub(chip.pos).normalize()
  const side = new THREE.Vector3().crossVectors(toSun, up).normalize()
  // On the sunward side of the moon and a little off to one side, so the moon stays in view behind it.
  const center = chip.pos.clone().addScaledVector(toSun, 115).addScaledVector(side, 36).addScaledVector(up, 6)
  // The viewer looks back from the sun's side, so the board's face is lit.
  const normal = toSun.clone().addScaledVector(side, -0.3).addScaledVector(up, 0.12).normalize()
  // Board face (+Y) toward the viewer, tilted back; long side (+X) level and to the viewer's right.
  const face = normal.clone().addScaledVector(up, 1.15).normalize()
  const x = new THREE.Vector3().crossVectors(normal.clone().negate(), up).normalize()
  const y = face.clone().addScaledVector(x, -face.dot(x)).normalize()
  const z = new THREE.Vector3().crossVectors(x, y)
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
  /** World units per board unit (the board model is 10 x 6.6 units) */
  const scale = 4
  return { center, normal, quat, scale, width: 10 * scale, depth: 6.6 * scale }
})()

/* ---------- Agent city: a patch of the planet's night side ---------- */
export const CITY = (() => {
  const b = bodyById('agent-city')!
  const fromSun = b.pos.clone().sub(SUN_POS).normalize()
  const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), fromSun).normalize()
  // Mostly facing away from the sun (night), tilted up and toward the arrival side.
  // Near the top of the planet, leaning away from the sun: night, with the camera looking down at it.
  const normal = fromSun.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 0.85, 0)).addScaledVector(side, -0.15).normalize()
  const center = b.pos.clone().addScaledVector(normal, b.radius)
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)
  return { body: b, normal, center, quat, radius: b.radius }
})()
/** Tower positions in the city's local frame (x, z on the tangent plane) */
export const TOWERS = [
  { id: 'query', x: -5.0, z: -3.6 },
  { id: 'search', x: -1.4, z: -1.9 },
  { id: 'analysis', x: 1.9, z: 1.0 },
  { id: 'response', x: 4.6, z: 4.4 },
] as const
export const TOWER_HEIGHT = 3.2
/** City-local point on the curved surface */
export function cityLocal(x: number, z: number, h = 0, out = new THREE.Vector3()) {
  const R = CITY.radius
  const n = new THREE.Vector3(x, 0, z)
  const y = Math.sqrt(Math.max(R * R - x * x - z * z, 0)) - R
  const normal = new THREE.Vector3(x, y + R, z).normalize()
  return out.copy(n.setY(y)).addScaledVector(normal, h)
}
export function cityWorld(x: number, z: number, h = 0, out = new THREE.Vector3()) {
  return cityLocal(x, z, h, out).applyQuaternion(CITY.quat).add(CITY.center)
}

/* ---------- Education: a station orbiting the ocean planet ---------- */
export const STATION = { altitude: 64, size: 5 }
/** Hovers over the day side of the ocean planet, drifting slowly. */
export function stationPosition(t: number, out = new THREE.Vector3()) {
  const b = bodyById('education')!
  const toSun = SUN_POS.clone().sub(b.pos).normalize()
  const toSpawn = SPAWN.clone().sub(b.pos).normalize()
  out.copy(toSun).multiplyScalar(0.55).add(toSpawn.multiplyScalar(0.45)).add(new THREE.Vector3(0, 0.55, 0)).normalize()
  out.multiplyScalar(STATION.altitude).add(new THREE.Vector3(Math.sin(t * 0.05) * 3, Math.sin(t * 0.037) * 2, Math.cos(t * 0.05) * 3))
  return out.add(b.pos)
}

/* ---------- Skills constellation ---------- */
export const SKILLS_CENTER = new THREE.Vector3(620, 240, 760)
/** The constellation faces the start of the system. */
export const SKILLS_NORMAL = SPAWN.clone().sub(SKILLS_CENTER).setY(0).normalize().add(new THREE.Vector3(0, -0.45, 0)).normalize()
/** The constellation plane faces the docked camera upright: local x is screen right, local y is screen up. */
export const SKILLS_QUAT = (() => {
  const z = SKILLS_NORMAL.clone()
  const x = new THREE.Vector3(0, 1, 0).cross(z).normalize()
  const y = z.clone().cross(x).normalize()
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
})()

/* ---------- Contact: black hole ---------- */
export const BLACK_HOLE = {
  pos: new THREE.Vector3(-980, 170, -700),
  /** Schwarzschild radius in world units */
  rs: 14,
  /** disk plane normal */
  diskN: new THREE.Vector3(0.12, 1, 0.22).normalize(),
}

/* ---------- Meteors: six facts and one bright résumé meteor ---------- */
export interface MeteorDef {
  from: THREE.Vector3
  to: THREE.Vector3
  radius: number
  period: number
  phase: number
  fact: number | null // null = the bright résumé meteor
}
const M = (a: number[], b: number[], radius: number, period: number, phase: number, fact: number | null): MeteorDef => ({
  from: new THREE.Vector3(...a), to: new THREE.Vector3(...b), radius, period, phase, fact,
})
export const METEORS: MeteorDef[] = [
  M([-260, 40, 470], [220, -10, 380], 3.2, 70, 0.1, 0),
  M([180, 70, 600], [-120, 20, 300], 2.6, 60, 0.45, 1),
  M([-40, -40, 380], [300, 60, 520], 3.6, 80, 0.7, 2),
  M([120, 10, 250], [-260, 60, 520], 2.8, 75, 0.25, 3),
  M([60, 90, 700], [40, -30, 200], 3.0, 65, 0.85, 4),
  M([-200, -20, 260], [140, 40, 640], 2.4, 72, 0.55, 5),
  M([300, 25, 470], [-200, 45, 600], 4.6, 90, 0.35, null),
]
export function meteorPosition(m: MeteorDef, t: number, out = new THREE.Vector3()) {
  const u = (t / m.period + m.phase) % 1
  // ping-pong so the meteor drifts back and forth through the start area
  const k = u < 0.5 ? u * 2 : 2 - u * 2
  const e = k * k * (3 - 2 * k)
  return out.copy(m.from).lerp(m.to, e)
}

/** Spheres the ship gently slides around instead of crashing. */
export function obstacles(t: number): { pos: THREE.Vector3; radius: number }[] {
  return [
    { pos: SUN_POS, radius: SUN_RADIUS * 1.6 },
    { pos: GIANT.pos, radius: GIANT.radius * 1.15 },
    ...BODIES.map((b) => ({ pos: b.pos, radius: b.radius * (b.id === 'agent-city' ? 1.06 : 1.3) })),
    ...MOONS.map((m) => ({ pos: moonPosition(m, t), radius: m.radius * 1.5 })),
    { pos: BLACK_HOLE.pos, radius: BLACK_HOLE.rs * 4 },
    { pos: BOARD.center, radius: BOARD.width * 0.5 },
  ]
}
