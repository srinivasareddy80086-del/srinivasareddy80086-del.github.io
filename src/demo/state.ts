// State of the face detection demo, shared by the 3D board, the 2D board and the controls.
import { create } from 'zustand'
import { portfolio, type BoardPartId, type DemoSample } from '../content/portfolio.ts'
import type { Face } from './detector.ts'

export type Power = 'off' | 'booting' | 'ready'
export type RunStatus = 'idle' | 'running' | 'done' | 'error'
export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'
export type CamStatus = 'off' | 'starting' | 'on'
export type CamProblem = 'denied' | 'missing' | 'busy' | 'insecure' | 'failed'

export interface DemoResult {
  /** A sample photo, or a frame from the visitor's camera */
  source: DemoSample['id'] | 'camera'
  /** Every candidate the model reported (down to the floor score) */
  faces: Face[]
  /** Size of the image the model saw, in pixels */
  width: number
  height: number
  /** Time the model took, measured in the browser */
  ms: number
}

interface DemoState {
  power: Power
  /** Boot progress, 0 to 1 */
  boot: number
  /** Model download */
  load: LoadStatus
  loadProgress: number
  sample: DemoSample['id'] | null
  status: RunStatus
  result: DemoResult | null
  error: string | null
  /** Faces count only at or above this score (the confidence slider) */
  threshold: number
  view: 'simple' | 'engineer'
  cam: CamStatus
  camFacing: 'user' | 'environment'
  camProblem: CamProblem | null
  /** Camera checks per second right now */
  camRate: number
  /** More than one camera, or a phone: offer front and rear */
  camChoice: boolean
  part: BoardPartId | null
  /** Board turn set by the rotate buttons (radians); dragging adds to it in the 3D view */
  turn: number
  setPart: (p: BoardPartId | null) => void
  set: (s: Partial<DemoState>) => void
}

export const useDemo = create<DemoState>((set) => ({
  power: 'off',
  boot: 0,
  load: 'idle',
  loadProgress: 0,
  sample: null,
  status: 'idle',
  result: null,
  error: null,
  threshold: portfolio.faceDemo.settings.threshold,
  view: 'simple',
  cam: 'off',
  camFacing: 'user',
  camProblem: null,
  camRate: 0,
  camChoice: false,
  part: null,
  turn: 0,
  setPart: (part) => set({ part }),
  set: (s) => set(s),
}))

/** Faces that count at the current confidence setting. */
export const shownFaces = (r: DemoResult | null, threshold: number) => (r ? r.faces.filter((f) => f.score >= threshold - 1e-9) : [])

type ScreenState = Pick<DemoState, 'power' | 'boot' | 'status' | 'result' | 'sample' | 'load' | 'loadProgress' | 'threshold' | 'cam'>

/** Words on the board's screen for the current state. */
export function screenText(s: ScreenState): { lines: string[]; tone: 'off' | 'info' | 'face' | 'none' } {
  if (s.power === 'off') return { lines: [], tone: 'off' }
  if (s.power === 'booting') return { lines: ['Starting', '▮'.repeat(Math.round(s.boot * 8)).padEnd(8, '▯')], tone: 'info' }
  if (s.load === 'loading') return { lines: ['Loading model', `${Math.round(s.loadProgress * 100)}%`], tone: 'info' }
  if (s.load === 'error') return { lines: ['Model did', 'not load'], tone: 'none' }
  if (s.cam === 'starting') return { lines: ['Starting', 'camera'], tone: 'info' }
  if (s.status === 'error') return { lines: ['Could not', 'run'], tone: 'none' }
  if (s.result && (s.status === 'done' || s.cam === 'on'))
    return shownFaces(s.result, s.threshold).length ? { lines: ['Face', 'detected'], tone: 'face' } : { lines: ['No face', 'detected'], tone: 'none' }
  if (s.status === 'running') return { lines: ['Analyzing'], tone: 'info' }
  return { lines: ['Ready.', 'Choose an', 'image'], tone: 'info' }
}
