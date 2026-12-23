// What the demo's buttons do. Images stay in the browser: they are read from the site's own
// sample files and passed to the model in memory, never uploaded or stored.
import { portfolio, type DemoSample } from '../content/portfolio.ts'
import { ROOT } from '../route.ts'
import { prefersReducedMotion } from '../store.ts'
import { useDemo } from './state.ts'

const BOOT_MS = 2200
let bootTimer = 0

/** Downloads the model and its runtime, with progress. Safe to call again after a failure. */
export function loadModel() {
  const st = useDemo.getState()
  if (st.load === 'loading' || st.load === 'ready') return
  useDemo.setState({ load: 'loading', loadProgress: 0 })
  void import('./detector.ts')
    .then((m) =>
      m.loadDetector((loaded, total) => {
        if (useDemo.getState().load === 'loading') useDemo.setState({ loadProgress: Math.min(0.99, loaded / total) })
      }),
    )
    .then(() => {
      if (useDemo.getState().power !== 'off') useDemo.setState({ load: 'ready', loadProgress: 1 })
    })
    .catch((e) => {
      console.warn('Face detection model did not load', e)
      if (useDemo.getState().power !== 'off') useDemo.setState({ load: 'error' })
    })
}

/** Power on: a short boot sequence while the model downloads. Reduced motion skips the sequence. */
export function powerOn() {
  const st = useDemo.getState()
  if (st.power !== 'off') return
  if (prefersReducedMotion()) useDemo.setState({ power: 'ready', boot: 1 })
  else {
    const t0 = performance.now()
    useDemo.setState({ power: 'booting', boot: 0 })
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / BOOT_MS)
      useDemo.setState({ boot: k })
      if (k < 1) bootTimer = requestAnimationFrame(step)
      else useDemo.setState({ power: 'ready' })
    }
    bootTimer = requestAnimationFrame(step)
  }
  loadModel()
}

export function powerOff() {
  cancelAnimationFrame(bootTimer)
  void import('./camera.ts').then((c) => c.stopCamera())
  const loaded = useDemo.getState().load === 'ready'
  useDemo.setState({ power: 'off', boot: 0, status: 'idle', result: null, sample: null, error: null, load: loaded ? 'ready' : 'idle', loadProgress: loaded ? 1 : 0 })
}

export const sampleById = (id: DemoSample['id']) => portfolio.faceDemo.samples.find((s) => s.id === id)!
export const sampleUrl = (s: DemoSample) => ROOT + s.src

const images = new Map<string, Promise<HTMLImageElement>>()
/** A sample photo from the site, decoded once. */
export function loadImage(src: string) {
  let p = images.get(src)
  if (!p) {
    p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('The image did not load.'))
      img.src = src
    })
    p.catch(() => images.delete(src))
    images.set(src, p)
  }
  return p
}

let run = 0
/** Runs the real browser model on a sample photo and records exactly what it returned. */
export async function runSample(id: DemoSample['id']) {
  const st = useDemo.getState()
  if (st.power !== 'ready' || st.load !== 'ready') return
  if (st.cam !== 'off') (await import('./camera.ts')).stopCamera()
  const mine = ++run
  const s = sampleById(id)
  useDemo.setState({ sample: id, status: 'running', result: null, error: null })
  try {
    const { detectFaces } = await import('./detector.ts')
    const img = await loadImage(sampleUrl(s))
    if (mine !== run) return
    // Let the screen show "Analyzing" for a frame before the model takes the main thread.
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
    const { faces, ms } = await detectFaces(img)
    if (mine !== run) return
    useDemo.setState({ status: 'done', result: { source: id, faces, width: img.naturalWidth, height: img.naturalHeight, ms } })
  } catch (e) {
    if (mine !== run) return
    console.warn('Face detection demo failed', e)
    useDemo.setState({ status: 'error', error: 'The browser model could not run on this device. Try another browser, or reload the page.' })
  }
}

/** Cancels a sample run that is still in progress (used when the camera starts). */
export function cancelSample() {
  run++
}
