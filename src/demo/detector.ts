// Real face detection in the browser: Google's MediaPipe BlazeFace (short range), Apache 2.0.
// The runtime and the model are files hosted with the site and loaded only when the board is
// powered on. Everything runs on the visitor's device; no image or video frame is sent anywhere.
import type { FaceDetector } from '@mediapipe/tasks-vision'
import { portfolio } from '../content/portfolio.ts'
import { ROOT } from '../route.ts'

export interface Face {
  /** Box in source pixels */
  x: number
  y: number
  w: number
  h: number
  /** The model's confidence score, 0 to 1 */
  score: number
  /** Points the model marks on the face, in source pixels */
  points: { x: number; y: number }[]
}

export interface Detection {
  faces: Face[]
  /** Time the model took on this device, in milliseconds (measured in the browser) */
  ms: number
}

export type LoadProgress = (loaded: number, total: number) => void

const M = portfolio.faceDemo.model
let loading: Promise<FaceDetector> | null = null
let listeners: LoadProgress[] = []

/** Fetches a file and reports bytes as they arrive. */
async function fetchBytes(url: string, onBytes: (n: number, size: number) => void) {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`${url} returned ${res.status}`)
  // A compressed response's length is not the size of what arrives, so only trust it when plain.
  const size = res.headers.get('content-encoding') ? 0 : Number(res.headers.get('content-length') ?? 0)
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
    n += value.byteLength
    onBytes(n, size)
  }
  const out = new Uint8Array(n)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.byteLength
  }
  return out
}

/** Loads the runtime and the model once, reporting download progress. A failure can be retried. */
export function loadDetector(onProgress?: LoadProgress) {
  if (onProgress) listeners.push(onProgress)
  if (!loading) {
    const expected = portfolio.faceDemo.download.mb * 1e6
    loading = import('@mediapipe/tasks-vision')
      .then(async ({ FaceDetector, FilesetResolver }) => {
        const files = await FilesetResolver.forVisionTasks(ROOT + M.runtime)
        const got = { wasm: 0, model: 0 }
        const sizes = { wasm: 0, model: 0 }
        const report = () => {
          const total = sizes.wasm && sizes.model ? sizes.wasm + sizes.model : expected
          for (const l of listeners) l(got.wasm + got.model, total)
        }
        const [wasm, model] = await Promise.all([
          fetchBytes(files.wasmBinaryPath, (n, s) => ((got.wasm = n), (sizes.wasm = s), report())),
          fetchBytes(ROOT + M.file, (n, s) => ((got.model = n), (sizes.model = s), report())),
        ])
        // The runtime reads its binary from this in-memory copy, so it is downloaded only once.
        const wasmUrl = URL.createObjectURL(new Blob([wasm as BlobPart], { type: 'application/wasm' }))
        try {
          return await FaceDetector.createFromOptions(
            { ...files, wasmBinaryPath: wasmUrl },
            {
              baseOptions: { modelAssetBuffer: model, delegate: 'CPU' },
              runningMode: 'IMAGE',
              // Report candidates down to the floor; the demo's slider decides which ones count.
              minDetectionConfidence: portfolio.faceDemo.settings.floor,
            },
          )
        } finally {
          URL.revokeObjectURL(wasmUrl)
        }
      })
      .then((d) => {
        listeners = []
        return d
      })
      .catch((e) => {
        loading = null
        listeners = []
        throw e
      })
  }
  return loading
}

type Source = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement

const sizeOf = (s: Source) =>
  s instanceof HTMLImageElement ? [s.naturalWidth, s.naturalHeight] : s instanceof HTMLVideoElement ? [s.videoWidth, s.videoHeight] : [s.width, s.height]

/** Runs the model on an image, canvas or playing video, and times it. */
export async function detectFaces(src: Source): Promise<Detection> {
  const d = await loadDetector()
  const [w, h] = sizeOf(src)
  const t0 = performance.now()
  const out = d.detect(src)
  const ms = performance.now() - t0
  const faces = out.detections.flatMap((x) =>
    x.boundingBox
      ? [
          {
            x: x.boundingBox.originX,
            y: x.boundingBox.originY,
            w: x.boundingBox.width,
            h: x.boundingBox.height,
            score: x.categories[0]?.score ?? 0,
            points: (x.keypoints ?? []).map((k) => ({ x: k.x * w, y: k.y * h })),
          },
        ]
      : [],
  )
  return { faces, ms }
}
