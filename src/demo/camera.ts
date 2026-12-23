// "Use my camera": the visitor's own camera, started only by a click. Frames go from the camera
// to the browser model in memory and are never uploaded, recorded or saved. The camera stops
// with the Stop button, when the board is powered off, when the visitor leaves the demo or
// changes scene, and when the tab is hidden or closed.
import { portfolio } from '../content/portfolio.ts'
import { isPhone } from '../device.ts'
import { cancelSample } from './actions.ts'
import { useDemo, type CamProblem } from './state.ts'

let stream: MediaStream | null = null
let timer = 0
let gen = 0
let video: HTMLVideoElement | null = null
/** Smoothed time the model takes per frame, in milliseconds */
let avgMs = 0
/** The first check includes start-up work, so it is left out of the average */
let checks = 0

/** The one video element the live view shows. It is muted, inline and never recorded. */
export function cameraVideo() {
  if (!video) {
    video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.setAttribute('playsinline', '')
    video.setAttribute('aria-hidden', 'true')
    video.className = 'fd-video'
  }
  return video
}

function problemOf(e: unknown): CamProblem {
  const name = e instanceof DOMException || e instanceof Error ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'missing'
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'busy'
  return 'failed'
}

function fail(problem: CamProblem) {
  stopCamera()
  useDemo.setState({ camProblem: problem })
}

/** Starts the camera after a click. Front ('user') or rear ('environment'). */
export async function startCamera(facing: 'user' | 'environment' = useDemo.getState().camFacing) {
  const st = useDemo.getState()
  if (st.power !== 'ready' || st.load !== 'ready') return
  stopCamera()
  cancelSample()
  const mine = ++gen
  useDemo.setState({ cam: 'starting', camFacing: facing, camProblem: null, sample: null, status: 'idle', result: null, error: null })
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return fail('insecure')
  let s: MediaStream
  try {
    s = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 640 }, height: { ideal: 480 } },
    })
  } catch (e) {
    if (mine === gen) fail(problemOf(e))
    return
  }
  // The visitor may have stopped, left or hidden the tab while the browser was asking.
  if (mine !== gen || document.hidden || useDemo.getState().power !== 'ready') {
    for (const t of s.getTracks()) t.stop()
    return
  }
  stream = s
  for (const t of s.getTracks()) t.addEventListener('ended', () => mine === gen && stopCamera())
  const v = cameraVideo()
  v.srcObject = s
  try {
    await v.play()
  } catch (e) {
    if (mine === gen) fail(problemOf(e))
    return
  }
  if (mine !== gen) return
  avgMs = 0
  checks = 0
  useDemo.setState({ cam: 'on' })
  void navigator.mediaDevices
    .enumerateDevices?.()
    .then((d) => mine === gen && useDemo.setState({ camChoice: isPhone() || d.filter((x) => x.kind === 'videoinput').length > 1 }))
    .catch(() => {})
  void loop(mine)
}

/** Checks frames at a rate the device can keep up with: lower on phones, and lower again when slow. */
async function loop(mine: number) {
  if (mine !== gen || !stream || !video) return
  const { detectFaces } = await import('./detector.ts')
  if (video.readyState >= 2 && video.videoWidth) {
    try {
      const { faces, ms } = await detectFaces(video)
      if (mine !== gen) return
      if (checks++ > 0) avgMs = avgMs ? avgMs * 0.8 + ms * 0.2 : ms
      useDemo.setState({ result: { source: 'camera', faces, width: video.videoWidth, height: video.videoHeight, ms: avgMs || ms } })
    } catch (e) {
      console.warn('Face detection on the camera failed', e)
      return fail('failed')
    }
  }
  const r = portfolio.faceDemo.settings.cameraRate
  const most = isPhone() ? r.phone : r.other
  // Spend at most a quarter of the time on the model, and check at least once a second.
  const wait = Math.min(1000, Math.max(1000 / most, avgMs * 4))
  useDemo.setState({ camRate: Math.round((1000 / wait) * 10) / 10 })
  timer = window.setTimeout(() => void loop(mine), wait)
}

/** Stops every camera track and clears the live view. */
export function stopCamera() {
  gen++
  clearTimeout(timer)
  if (stream) for (const t of stream.getTracks()) t.stop()
  stream = null
  if (video) {
    video.pause()
    video.srcObject = null
  }
  const st = useDemo.getState()
  if (st.cam !== 'off' || st.result?.source === 'camera')
    useDemo.setState({ cam: 'off', camRate: 0, ...(st.result?.source === 'camera' ? { result: null } : {}) })
}

/** Grabs the current frame into a canvas kept only in memory, for the step-by-step view. */
export function grabFrame() {
  const v = video
  if (!v || !v.videoWidth) return null
  const c = document.createElement('canvas')
  c.width = v.videoWidth
  c.height = v.videoHeight
  const g = c.getContext('2d')!
  // Match what the visitor sees: the front camera is shown mirrored.
  if (useDemo.getState().camFacing === 'user') {
    g.translate(c.width, 0)
    g.scale(-1, 1)
  }
  g.drawImage(v, 0, 0)
  return c
}

// Hidden or closed tabs never keep the camera on.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => document.hidden && stopCamera())
  window.addEventListener('pagehide', () => stopCamera())
}
