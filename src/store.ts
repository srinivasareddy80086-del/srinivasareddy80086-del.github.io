// Navigation and preference state, kept in sync with the URL so scenes and roles
// are shareable (?scene=experience&role=data-scientist&moon=kireeti) and Back works.
import { create } from 'zustand'
import { portfolio, type DestinationId, type ExperienceId, type RoleId } from './content/portfolio.ts'
import { firstJobFor, projectBySlug } from './content/derived.ts'
import { DEMO_HREF, demoFromPath, projectFromPath, projectPath, ROOT } from './route.ts'

/** 'face-demo' is the illustrative board beside the chip moon, with its own page (/demos/face-detection/). */
export type SceneId = 'eruption' | 'mission' | 'explore' | 'quick' | 'face-demo' | DestinationId

const SCENES: SceneId[] = ['eruption', 'mission', 'explore', 'quick', 'face-demo', 'experience', 'agent-city', 'chip-moon', 'skills', 'education', 'contact']
const ROLES = portfolio.roles.map((r) => r.id)
const MOONS = portfolio.experience.map((e) => e.id)

const ls = {
  get(k: string) {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v)
    } catch {
      /* private mode */
    }
  },
}

export const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
export const isTouchDevice = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches

interface UrlState {
  scene: SceneId
  role: RoleId
  moon: ExperienceId | null
  resume: boolean
  /** A project's own shareable page (?project=<slug>), shown as a plain page over everything else */
  project: string | null
}

function readUrl(): UrlState {
  const q = new URLSearchParams(location.search)
  const s = q.get('scene') as SceneId | null
  const r = q.get('role') as RoleId | null
  const m = q.get('moon') as ExperienceId | null
  let scene: SceneId
  if (demoFromPath()) scene = 'face-demo'
  else if (s && SCENES.includes(s)) scene = s
  // First visit: the opening screen (the role choice sits on it and is optional). Return visits go straight in.
  else if (!ls.get('eruptionSeen') && !prefersReducedMotion()) scene = 'eruption'
  else scene = 'explore'
  const role = r && ROLES.includes(r) ? r : portfolio.defaultRole
  // Experience always opens on a job: the latest one.
  const moon = m && MOONS.includes(m) ? m : scene === 'experience' ? firstJobFor() : null
  // A project page lives at /projects/<slug>/; the older ?project=<slug> address still works and is moved there.
  const pr = projectFromPath() ?? q.get('project')
  return { scene, role, moon, resume: q.get('resume') === '1', project: projectBySlug(pr) ? pr : null }
}

function urlFor(st: UrlState) {
  const q = new URLSearchParams()
  if (st.scene !== 'eruption' && st.scene !== 'face-demo') q.set('scene', st.scene)
  if (st.role !== portfolio.defaultRole) q.set('role', st.role)
  if (st.moon && st.scene === 'experience') q.set('moon', st.moon)
  if (st.resume) q.set('resume', '1')
  if (st.project) return projectPath(st.project) + (st.resume ? '?resume=1' : '')
  const qs = q.toString()
  if (st.scene === 'face-demo') return DEMO_HREF() + (qs ? `?${qs}` : '')
  return ROOT + (qs ? `?${qs}` : '') + (projectFromPath() || demoFromPath() ? '' : location.hash)
}

interface Store extends UrlState {
  sound: boolean
  volume: number
  reducedMotion: boolean
  touch: boolean
  /** Ship has arrived at the current destination */
  docked: boolean
  /** Set to true for a single navigation that came from a direct link or Back */
  instant: boolean
  /** A short note shown over the scene, e.g. a preview-build notice */
  toast: string | null
  /** Résumé opens with the shatter-and-rise effect */
  resumeFx: boolean
  /** 60-second tour: index of the current stop, or null when not touring */
  tour: number | null
  /** Meteor facts found so far (indexes into portfolio.meteorFacts) */
  facts: number[]
  /** The fact just revealed by a meteor */
  fact: number | null
  /** Optional on-screen joystick for touch screens (off by default) */
  joystick: boolean
  /** Details for the current place are shown (a bottom sheet on phones can be swiped away) */
  sheetOpen: boolean
  /** Frames stayed slow even at the lowest quality: offer Quick View */
  slowOffer: boolean
  setJoystick: (on: boolean) => void
  setSheetOpen: (open: boolean) => void
  setSlowOffer: (on: boolean) => void
  startTour: () => void
  stopTour: () => void
  setTourStep: (i: number) => void
  revealFact: (i: number) => void
  clearFact: () => void
  go: (scene: SceneId, opts?: { moon?: ExperienceId | null; replace?: boolean }) => void
  setMoon: (moon: ExperienceId | null) => void
  setRole: (role: RoleId) => void
  openResume: (open: boolean, fx?: boolean) => void
  openProject: (slug: string | null) => void
  setSound: (on: boolean) => void
  setVolume: (v: number) => void
  setDocked: (d: boolean) => void
  setToast: (t: string | null) => void
  clearInstant: () => void
}

const initial = readUrl()
// Old ?project=<slug> links: show the page at its own address.
if (initial.project && !projectFromPath()) history.replaceState(null, '', projectPath(initial.project))

export const useStore = create<Store>((set, get) => {
  const commit = (next: Partial<UrlState>, replace = false) => {
    const st = { ...get(), ...next }
    const url = urlFor(st)
    if (url !== location.pathname + location.search + location.hash) {
      if (replace) history.replaceState(null, '', url)
      else history.pushState(null, '', url)
    }
    set({ ...next, instant: false })
  }
  return {
    ...initial,
    sound: ls.get('sound') === 'on',
    volume: Number(ls.get('volume') ?? 0.6),
    reducedMotion: prefersReducedMotion(),
    touch: isTouchDevice(),
    docked: false,
    instant: true,
    toast: null,
    resumeFx: false,
    tour: null,
    facts: [],
    fact: null,
    joystick: ls.get('joystick') === 'on',
    sheetOpen: true,
    slowOffer: false,
    setJoystick: (on) => {
      ls.set('joystick', on ? 'on' : 'off')
      set({ joystick: on })
    },
    setSheetOpen: (open) => set({ sheetOpen: open }),
    setSlowOffer: (on) => set({ slowOffer: on }),
    startTour: () => set({ tour: 0 }),
    stopTour: () => set({ tour: null }),
    setTourStep: (i) => set({ tour: i }),
    revealFact: (i) => set((st) => ({ fact: i, facts: st.facts.includes(i) ? st.facts : [...st.facts, i] })),
    clearFact: () => set({ fact: null }),
    go: (scene, opts = {}) => {
      if (scene !== 'eruption') ls.set('eruptionSeen', '1')
      let moon = opts.moon !== undefined ? opts.moon : scene === 'experience' ? get().moon : null
      if (scene === 'experience' && !moon) moon = firstJobFor()
      if (scene !== get().scene) set({ docked: false, sheetOpen: true })
      commit({ scene, moon, project: null }, opts.replace)
    },
    setMoon: (moon) => {
      set({ docked: false, sheetOpen: true })
      commit({ scene: 'experience', moon: moon ?? firstJobFor() })
    },
    setRole: (role) => commit({ role }, true),
    openResume: (open, fx = false) => {
      set({ resumeFx: open && fx && !get().reducedMotion })
      commit({ resume: open })
    },
    openProject: (slug) => {
      commit({ project: slug })
      window.scrollTo(0, 0)
    },
    setSound: (on) => {
      ls.set('sound', on ? 'on' : 'off')
      set({ sound: on })
    },
    setVolume: (v) => {
      ls.set('volume', String(v))
      set({ volume: v })
    },
    setDocked: (d) => set({ docked: d }),
    setToast: (t) => set({ toast: t }),
    clearInstant: () => set({ instant: false }),
  }
})

// Browser Back / Forward: restore state from the URL and move there without a long flight.
window.addEventListener('popstate', () => useStore.setState({ ...readUrl(), docked: false, instant: true, sheetOpen: true }))

const motionQuery = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null
motionQuery?.addEventListener('change', (e) => useStore.setState({ reducedMotion: e.matches }))

export const currentRole = (id: RoleId) => portfolio.roles.find((r) => r.id === id) ?? portfolio.roles[0]
