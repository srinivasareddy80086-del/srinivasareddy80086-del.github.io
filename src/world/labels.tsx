// In-world labels: real HTML buttons, positioned each frame by projecting 3D points.
import { useCallback, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { portfolio, type DestinationId, type ExperienceId, type RoleId } from '../content/portfolio.ts'
import { useStore, type SceneId } from '../store.ts'
import { careerYears, relatedSkills } from '../content/derived.ts'
import { BLACK_HOLE, BODIES, cityWorld, clock, GIANT, MOONS, moonPosition, SKILLS_CENTER, stationPosition, SUN_POS, SUN_RADIUS, TOWER_HEIGHT, TOWERS } from './layout.ts'
import { useCity } from './City.tsx'
import { ALL_SKILLS, PROOFS, skillWorld, useSkills, proofsFor, STAR_LAYOUT } from './Skills.tsx'
import { wormholeSlots, wormholeWorld } from './Mission.tsx'
import { uiTick } from './audio.ts'
import { skillsScale } from './Ship.tsx'

const FIRST_PAIR = portfolio.skills[0].items.slice(0, 2)
const _pa = new THREE.Vector3(), _pb = new THREE.Vector3()

type Kind = 'place' | 'moon' | 'tower' | 'skill' | 'proof' | 'role' | 'group'
interface LabelDef {
  id: string
  text: string
  /** Smaller lines under the name, e.g. employers and years */
  sub?: string[]
  kind: Kind
  pos: (aspect: number) => THREE.Vector3 | undefined
  dest?: DestinationId
  moon?: ExperienceId
  key?: string
}

const UP = new THREE.Vector3(0, 1, 0)
const els = new Map<string, HTMLElement>()
const P = portfolio
// What a recruiter sees on each place before flying there, all taken from portfolio.ts.
const PLACE_SUB: Partial<Record<DestinationId, string[]>> = {
  experience: [P.experience.map((e) => e.short).join(', '), careerYears()],
  education: [P.education[0].short],
  'agent-city': [P.projects.stockAssistant.name],
  'chip-moon': [P.projects.faceDetection.short],
  contact: [['Email', 'LinkedIn', ...(P.links.github ? ['GitHub'] : [])].join(', ')],
}

const placeLabels: LabelDef[] = [
  ...BODIES.map((b) => ({ id: b.id, text: b.label, sub: PLACE_SUB[b.id], kind: 'place' as const, dest: b.id, pos: () => b.pos.clone().addScaledVector(UP, b.radius * 1.4) })),
  { id: 'experience', text: 'Experience', sub: PLACE_SUB.experience, kind: 'place', dest: 'experience', pos: () => GIANT.pos.clone().addScaledVector(UP, GIANT.radius * 1.5) },
  { id: 'skills', text: 'Skills', kind: 'place', dest: 'skills', pos: () => SKILLS_CENTER.clone().addScaledVector(UP, 115) },
  { id: 'contact', text: 'Contact', sub: PLACE_SUB.contact, kind: 'place', dest: 'contact', pos: () => BLACK_HOLE.pos.clone().addScaledVector(UP, BLACK_HOLE.rs * 7) },
]
const moonLabels: LabelDef[] = MOONS.map((m) => ({
  id: 'moon-' + m.id,
  text: portfolio.experience.find((e) => e.id === m.id)!.company,
  kind: 'moon',
  moon: m.id,
  pos: () => moonPosition(m, clock.t).addScaledVector(UP, m.radius * 1.8),
}))
const towerLabels: LabelDef[] = TOWERS.map((t, i) => ({
  id: 'tower-' + t.id,
  text: portfolio.projects.stockAssistant.steps[i].label,
  kind: 'tower',
  key: t.id,
  pos: () => cityWorld(t.x, t.z, TOWER_HEIGHT + 1.4),
}))
const stationLabel: LabelDef = { id: 'station', text: 'Education station', kind: 'place', dest: 'education', pos: () => stationPosition(clock.t).addScaledVector(UP, 8) }
const skillLabels: LabelDef[] = [
  ...ALL_SKILLS.map((s) => ({ id: 'skill-' + s.name, text: s.name, kind: 'skill' as const, key: s.name, pos: () => skillWorld.get(s.name) })),
  ...PROOFS.map((p) => ({ id: 'proof-' + p.id, text: p.label, kind: 'proof' as const, key: p.id, pos: () => skillWorld.get('proof:' + p.id) })),
  ...[...STAR_LAYOUT.groups.keys()].map((g) => ({ id: 'group-' + g, text: g, kind: 'group' as const, key: g, pos: () => skillWorld.get('group:' + g) })),
]
/** In the constellation, labels that would touch another are skipped; the work, the selection and related skills go first. */
function skillPriority(l: LabelDef, sel: string | null, near: Set<string> | null) {
  if (l.kind === 'proof' || l.kind === 'group') return 0
  if (l.key === sel) return 1
  return near?.has(l.key!) ? 2 : 3
}
const roleLabels: LabelDef[] = portfolio.roles.map((r, i) => ({
  id: 'role-' + r.id,
  text: r.label,
  kind: 'role',
  key: r.id,
  pos: (aspect) => {
    const s = wormholeSlots(aspect)
    return wormholeWorld(s.pos[i].clone().add(new THREE.Vector3(0, -s.radius * 1.15, 0)))
  },
}))

function visibleLabels(scene: SceneId): LabelDef[] {
  if (scene === 'eruption') return []
  if (scene === 'mission') return roleLabels
  const places = placeLabels.filter((l) => l.dest !== scene && !(scene === 'education' && l.id === 'education'))
  if (scene === 'experience') return [...places, ...moonLabels]
  if (scene === 'agent-city') return [...places.filter((l) => l.id !== 'agent-city'), ...towerLabels]
  if (scene === 'skills') return skillLabels
  // At the demo board the chip moon sits behind it: its label would cover the board.
  if (scene === 'face-demo') return places.filter((l) => l.id !== 'chip-moon')
  if (scene === 'education') return [...places, stationLabel]
  return places
}

const OCCLUDERS = '.hud-panel, .hud-top, .hud-id, .hud-menu, .hud-hints, .hud-fact, .hud-tour, .hud-sheet__reopen, .hud-stick, .hud-slow'

/** Solid bodies that can stand between the camera and a label. */
function solids(t: number) {
  return [
    { c: SUN_POS, r: SUN_RADIUS },
    { c: GIANT.pos, r: GIANT.radius },
    ...BODIES.map((b) => ({ c: b.pos, r: b.radius })),
    ...MOONS.map((m) => ({ c: moonPosition(m, t), r: m.radius })),
  ]
}
const _d = new THREE.Vector3()
const _oc = new THREE.Vector3()
/** True when a body other than the label's own lies on the line from the camera to the label. */
function blocked(cam: THREE.Vector3, p: THREE.Vector3, bodies: { c: THREE.Vector3; r: number }[]) {
  _d.copy(p).sub(cam)
  const len = _d.length()
  _d.divideScalar(len)
  for (const { c, r } of bodies) {
    if (p.distanceTo(c) < r * 1.7) continue // the label's own body
    _oc.copy(c).sub(cam)
    const along = _oc.dot(_d)
    if (along <= 0 || along >= len) continue
    if (_oc.lengthSq() - along * along < r * r * 0.96) return true
  }
  return false
}

/** Inside the Canvas: moves each label to its projected screen position. */
export function LabelProjector() {
  const v = new THREE.Vector3()
  const placed: { x: number; y: number; w: number; h: number }[] = []
  const taken: { x: number; y: number; w: number; h: number }[] = []
  useFrame(({ camera, size }) => {
    const scene = useStore.getState().scene
    placed.length = 0
    taken.length = 0
    let bodies: ReturnType<typeof solids> | null = null
    // HUD pieces that sit over the scene: a label under one is hidden, not shown through it.
    const covers =
      scene === 'mission'
        ? []
        : Array.from(document.querySelectorAll(OCCLUDERS), (e) => e.getBoundingClientRect()).filter((r) => r.width > 0)
    let list = visibleLabels(scene)
    if (scene === 'skills') {
      // In a smaller free space the field is drawn smaller, and the names shrink with it so rows never touch.
      // Measured on screen: the gap between two neighboring stars in a column, against the 19 px rows of the full size.
      const a = skillWorld.get(FIRST_PAIR[0]), b = skillWorld.get(FIRST_PAIR[1])
      let rowPx = 19 * (skillsScale() / 2.25)
      if (a && b) {
        const ya = _pa.copy(a).project(camera).y, yb = _pb.copy(b).project(camera).y
        rowPx = (Math.abs(ya - yb) / 2) * size.height
      }
      const k = Math.max(0.6, Math.min(1, (rowPx - 1.5) / 18)).toFixed(2)
      const box = document.querySelector<HTMLElement>('.world-labels')
      if (box && box.style.getPropertyValue('--skill-scale') !== k) box.style.setProperty('--skill-scale', k)
      const sel = useSkills.getState().selected
      const near = sel ? new Set(relatedSkills(sel)) : null
      list = [...list].sort((a, b) => skillPriority(a, sel, near) - skillPriority(b, sel, near))
    }
    for (const l of list) {
      const el = els.get(l.id)
      if (!el) continue
      const p = l.pos(size.width / size.height)
      if (!p) continue
      v.copy(p).project(camera)
      const behind = v.z > 1
      const onScreen = !behind && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05
      // In open space, a place that is off screen gets a marker on the nearest edge, pointing to it.
      const edge = !onScreen && scene === 'explore' && l.kind === 'place'
      el.classList.toggle('is-edge', edge)
      if (!onScreen && !edge) {
        el.style.visibility = 'hidden'
        continue
      }
      el.style.visibility = 'visible'
      const w = el.offsetWidth / 2, h = el.offsetHeight / 2
      let x: number, y: number
      if (edge) {
        let ex = behind ? -v.x : v.x
        let ey = behind ? -v.y : v.y
        if (Math.abs(ex) < 1e-3 && Math.abs(ey) < 1e-3) ey = -1
        const m = Math.max(Math.abs(ex), Math.abs(ey))
        ex /= m
        ey /= m
        x = Math.min(size.width - w - 8, Math.max(w + 8, ((ex + 1) / 2) * size.width))
        y = Math.min(size.height - h - 8, Math.max(h + 8, ((1 - ey) / 2) * size.height))
        // Edge markers never pile up: step along the edge, away from the middle, until there is room.
        const dir = y < size.height / 2 ? 1 : -1
        for (let n = 0; n < 6 && placed.some((r) => Math.abs(r.x - x) < r.w + w && Math.abs(r.y - y) < r.h + h + 3); n++) y += dir * (h * 2 + 6)
        placed.push({ x, y, w, h })
        const arrow = el.firstElementChild as HTMLElement | null
        if (arrow) arrow.style.transform = `rotate(${Math.atan2(-ey, ex)}rad)`
      } else {
        x = Math.min(size.width - w - 6, Math.max(w + 6, ((v.x + 1) / 2) * size.width))
        y = ((1 - v.y) / 2) * size.height
      }
      const yOff = l.kind === 'role' || edge ? 0 : -50
      // Skill and group names start just right of their star, so columns read like lists.
      const leftAligned = l.kind === 'skill' || l.kind === 'group'
      if (leftAligned) x = ((v.x + 1) / 2) * size.width + 7 + w
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, ${edge ? -50 : yOff}%)`
      if (scene === 'skills') {
        if (taken.some((r) => Math.abs(r.x - x) < r.w + w + 2 && Math.abs(r.y - y) < r.h + h + 1)) {
          el.style.visibility = 'hidden'
          continue
        }
        taken.push({ x, y, w, h })
      }
      const cy = l.kind === 'role' ? y + h : y
      const hits = (lx: number) => covers.find((r) => lx + w > r.left && lx - w < r.right && cy + h > r.top && cy - h < r.bottom)
      // A place label half under a side panel slides out beside it, if its planet is still in view.
      const under = !edge && l.kind === 'place' ? hits(x) : undefined
      if (under) {
        const ax = ((v.x + 1) / 2) * size.width
        const nx = ax > under.right - w ? under.right + w + 6 : ax < under.left + w ? under.left - w - 6 : x
        if (nx !== x && ax > under.left - w && ax < under.right + w && nx - w > 0 && nx + w < size.width && !hits(nx)) {
          x = nx
          el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
        }
      }
      const covered = !!hits(x)
      // Hidden under a HUD panel, past the top or bottom, or behind another planet.
      const solidHidden = !edge && (l.kind === 'place' || l.kind === 'moon') && blocked(camera.position, p, (bodies ??= solids(clock.t)))
      if (covered || cy - h < 0 || cy + h > size.height || solidHidden) el.style.visibility = 'hidden'
    }
  })
  return null
}

/** Outside the Canvas, in the HUD. */
export function WorldLabels() {
  const scene = useStore((s) => s.scene)
  const moon = useStore((s) => s.moon)
  const go = useStore((s) => s.go)
  const setMoon = useStore((s) => s.setMoon)
  const setRole = useStore((s) => s.setRole)
  const step = useCity((s) => s.step)
  const selectStep = useCity((s) => s.select)
  const skill = useSkills((s) => s.selected)
  const selectSkill = useSkills((s) => s.select)
  const reg = useCallback((id: string) => (el: HTMLElement | null) => {
    if (el) els.set(id, el)
    else els.delete(id)
  }, [])
  const firstRole = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (scene === 'mission') setTimeout(() => firstRole.current?.focus({ preventScroll: true }), 300)
  }, [scene])
  const lit = skill ? new Set<string>(proofsFor(skill)) : null
  const near = skill ? new Set<string>(relatedSkills(skill)) : null

  return (
    <div className={'world-labels' + (scene === 'skills' ? ' is-skills' : '')}>
      {visibleLabels(scene).map((l, idx) => {
        if (l.kind === 'group')
          return (
            <span key={l.id} ref={reg(l.id)} className="world-label world-label--group" style={{ visibility: 'hidden' }} aria-hidden="true">
              {l.text}
            </span>
          )
        if (l.kind === 'role') {
          const r = portfolio.roles.find((x) => x.id === l.key)!
          return (
            <button
              key={l.id}
              ref={(el) => {
                reg(l.id)(el)
                if (idx === 0) firstRole.current = el
              }}
              className="world-role"
              style={{ visibility: 'hidden' }}
              onClick={() => {
                uiTick()
                setRole(r.id as RoleId)
                go('explore')
              }}
            >
              <span className="world-role__name">{r.label}</span>
            </button>
          )
        }
        const active =
          (l.dest && scene === l.dest) ||
          (l.moon && moon === l.moon) ||
          (l.kind === 'tower' && step === l.key) ||
          (l.kind === 'skill' && skill === l.key) ||
          (l.kind === 'proof' && lit?.has(l.key!))
        const cls =
          'world-label world-label--' + l.kind + (active ? ' is-active' : '') + (l.kind === 'skill' && near?.has(l.key!) ? ' is-related' : '')
        return (
          <button
            key={l.id}
            ref={reg(l.id)}
            className={cls}
            style={{ visibility: 'hidden' }}
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => {
              uiTick()
              if (l.moon) setMoon(l.moon)
              else if (l.kind === 'tower') selectStep(l.key as never)
              else if (l.kind === 'skill') selectSkill(skill === l.key ? null : l.key!)
              else if (l.dest) go(l.dest, { moon: null })
            }}
          >
            <span className="world-label__arrow" aria-hidden="true">
              →
            </span>
            <span className="world-label__text">{l.text}</span>
            {l.sub?.map((t) => (
              <span key={t} className="world-label__sub">
                {t}
              </span>
            ))}
          </button>
        )
      })}
    </div>
  )
}
