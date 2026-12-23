// Step by step, using the visitor's actual image: Image, Resize, INT8 values, Find features,
// Result. Only the first and last steps are real data; the middle three are labeled
// "Illustration", because the browser model does not expose its internal data (and it does not
// use INT8: its file stores 16-bit floating point weights).
import { useEffect, useMemo, useRef, useState } from 'react'
import { portfolio } from '../content/portfolio.ts'
import { prefersReducedMotion } from '../store.ts'
import { shownFaces, useDemo, type DemoResult } from './state.ts'
import { H as Heading } from './heading.tsx'

const D = portfolio.faceDemo
const F = D.modelFile
const SIDE = 128
const STEP_MS = 2600
const pct = (x: number) => `${Math.round(x * 100)}%`

type Src = HTMLImageElement | HTMLCanvasElement
const sizeOf = (s: Src) => (s instanceof HTMLImageElement ? [s.naturalWidth, s.naturalHeight] : [s.width, s.height])

/** The image fitted into the model's documented 128 × 128 input (a recreation, not MediaPipe's own copy). */
function fitted(src: Src) {
  const c = document.createElement('canvas')
  c.width = c.height = SIDE
  const g = c.getContext('2d', { willReadFrequently: true })!
  const [w, h] = sizeOf(src)
  const k = Math.min(SIDE / w, SIDE / h)
  g.fillStyle = '#000'
  g.fillRect(0, 0, SIDE, SIDE)
  g.imageSmoothingQuality = 'high'
  g.drawImage(src, (SIDE - w * k) / 2, (SIDE - h * k) / 2, w * k, h * k)
  return { canvas: c, k, ox: (SIDE - w * k) / 2, oy: (SIDE - h * k) / 2, px: g.getImageData(0, 0, SIDE, SIDE).data }
}

const grayAt = (px: Uint8ClampedArray, x: number, y: number) => {
  const i = (Math.min(SIDE - 1, Math.max(0, y)) * SIDE + Math.min(SIDE - 1, Math.max(0, x))) * 4
  return 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
}

/** Sobel edge strength on the 128 × 128 copy: a simple, well-known feature filter (illustration). */
function edges(px: Uint8ClampedArray) {
  const c = document.createElement('canvas')
  c.width = c.height = SIDE
  const g = c.getContext('2d')!
  const out = g.createImageData(SIDE, SIDE)
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const a = (dx: number, dy: number) => grayAt(px, x + dx, y + dy)
      const gx = a(1, -1) + 2 * a(1, 0) + a(1, 1) - a(-1, -1) - 2 * a(-1, 0) - a(-1, 1)
      const gy = a(-1, 1) + 2 * a(0, 1) + a(1, 1) - a(-1, -1) - 2 * a(0, -1) - a(1, -1)
      const m = Math.min(255, Math.hypot(gx, gy) / 3)
      const i = (y * SIDE + x) * 4
      // Ice blue on black, the site's color for paths and selection.
      out.data[i] = m * 0.56
      out.data[i + 1] = m * 0.82
      out.data[i + 2] = m
      out.data[i + 3] = 255
    }
  g.putImageData(out, 0, 0)
  return c
}

const STEPS = ['Image', 'Resize', 'INT8 values', 'Find features', 'Result'] as const
const REAL = [true, false, false, false, true]

export default function Steps({ src, result }: { src: Src; result: DemoResult }) {
  const threshold = useDemo((s) => s.threshold)
  const view = useDemo((s) => s.view)
  const reduced = prefersReducedMotion()
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(!reduced)
  const [t, setT] = useState(reduced ? 1 : 0)
  const cv = useRef<HTMLCanvasElement>(null)
  const prep = useMemo(() => {
    const f = fitted(src)
    return { ...f, edges: edges(f.px) }
  }, [src])
  const faces = useMemo(() => shownFaces(result, threshold), [result, threshold])
  const [W, H] = sizeOf(src)
  // The 8 × 8 patch for the INT8 step: on the first face found, or the middle of the image.
  const patch = useMemo(() => {
    const f = faces[0]
    const cx = f ? prep.ox + (f.x + f.w / 2) * prep.k : SIDE / 2
    const cy = f ? prep.oy + (f.y + f.h * 0.4) * prep.k : SIDE / 2
    const x0 = Math.round(Math.min(SIDE - 8, Math.max(0, cx - 4)))
    const y0 = Math.round(Math.min(SIDE - 8, Math.max(0, cy - 4)))
    const v: number[] = []
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) v.push(Math.round(grayAt(prep.px, x0 + x, y0 + y)))
    return { x0, y0, v }
  }, [prep, faces])

  // Within-step animation, then the next step while playing. Reduced motion: no animation.
  useEffect(() => {
    if (reduced) {
      setT(1)
      return
    }
    setT(0)
    let raf = 0
    const t0 = performance.now()
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / (STEP_MS * 0.6))
      setT(k)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [step, src, reduced])
  useEffect(() => {
    if (!playing || step >= STEPS.length - 1) {
      if (step >= STEPS.length - 1) setPlaying(false)
      return
    }
    const id = setTimeout(() => setStep((s) => s + 1), STEP_MS)
    return () => clearTimeout(id)
  }, [playing, step])

  // Draw the current step.
  useEffect(() => {
    const c = cv.current
    if (!c) return
    const g = c.getContext('2d')!
    const S = c.width
    g.fillStyle = '#04070d'
    g.fillRect(0, 0, S, S)
    g.imageSmoothingEnabled = true
    const fit = () => {
      const k = Math.min(S / W, S / H)
      return { k, x: (S - W * k) / 2, y: (S - H * k) / 2 }
    }
    if (step === 0) {
      const f = fit()
      g.globalAlpha = t
      g.drawImage(src, f.x, f.y, W * f.k, H * f.k)
      g.globalAlpha = 1
    } else if (step === 1) {
      // From full detail down to 128 × 128 pixels.
      const n = Math.round(S - (S - SIDE) * t)
      const tmp = document.createElement('canvas')
      tmp.width = tmp.height = n
      tmp.getContext('2d')!.drawImage(prep.canvas, 0, 0, n, n)
      g.imageSmoothingEnabled = false
      g.drawImage(t < 1 ? tmp : prep.canvas, 0, 0, S, S)
    } else if (step === 2) {
      g.imageSmoothingEnabled = false
      g.globalAlpha = 0.35
      g.drawImage(prep.canvas, 0, 0, S, S)
      g.globalAlpha = 1
      const cell = S / 8
      const shown = Math.round(t * 64)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = `600 ${Math.round(cell * 0.32)}px Saira, sans-serif`
      patch.v.forEach((b, i) => {
        if (i >= shown) return
        const x = (i % 8) * cell
        const y = Math.floor(i / 8) * cell
        g.fillStyle = `rgb(${b},${b},${b})`
        g.fillRect(x + 1, y + 1, cell - 2, cell - 2)
        g.fillStyle = b > 140 ? '#070a12' : '#eaf0fa'
        g.fillText(String(b - 128), x + cell / 2, y + cell / 2)
      })
    } else if (step === 3) {
      g.imageSmoothingEnabled = false
      g.drawImage(prep.canvas, 0, 0, S, S)
      const rows = Math.round(SIDE * t)
      g.drawImage(prep.edges, 0, 0, SIDE, rows, 0, 0, S, (rows / SIDE) * S)
      if (t < 1) {
        g.fillStyle = '#8fd0ff'
        g.fillRect(0, (rows / SIDE) * S - 1, S, 2)
      }
    } else {
      const f = fit()
      g.drawImage(src, f.x, f.y, W * f.k, H * f.k)
      g.lineWidth = 2
      g.strokeStyle = '#8fd0ff'
      g.fillStyle = '#8fd0ff'
      faces.forEach((b) => {
        g.globalAlpha = t
        g.strokeRect(f.x + b.x * f.k, f.y + b.y * f.k, b.w * f.k, b.h * f.k)
        for (const p of b.points) {
          g.beginPath()
          g.arc(f.x + p.x * f.k, f.y + p.y * f.k, 2.5, 0, Math.PI * 2)
          g.fill()
        }
      })
      g.globalAlpha = 1
    }
  }, [step, t, src, prep, patch, faces, W, H])

  const real = REAL[step]
  const eng = view === 'engineer'
  const text = (() => {
    switch (step) {
      case 0:
        return eng
          ? `Your image, ${W} × ${H} pixels, passed to the browser model unchanged.`
          : `This is the image the browser model looks at: ${W} × ${H} pixels.`
      case 1:
        return eng
          ? `Input read from the model file: ${F.input}, ${F.inputType}. Google lists the input shape as 128 × 128. The runtime makes its own resized copy, which this page cannot see, so this is a recreation.`
          : 'The model works on a small square image of 128 × 128 pixels. This is your image fitted into that size.'
      case 2:
        return eng
          ? `INT8 maps each number to a whole number: real value = (int8 value − zero point) × scale. Here brightness 0 to 255 uses scale 1/255 and zero point −128, so each cell shows brightness − 128, in the range −128 to 127. Google lists full integer quantization as about 4 times smaller with a 3 times or greater speedup, for CPUs, Edge TPUs and microcontrollers. This browser model does not use INT8: its file stores weights as ${F.weights} numbers and takes ${F.inputType} input.`
          : `INT8 stores each number as a whole number from −128 to 127, which makes a model smaller and faster on small chips. My ESP32-S3 project used INT8 quantization. This browser model does not: it uses ${F.weights} numbers.`
      case 3:
        return eng
          ? `An edge filter (Sobel) on the 128 × 128 image, a simple example of finding features. The browser model learns its own filters, which this page cannot show. Read from its file: ${F.conv} convolution layers and ${F.depthwise} depthwise convolution layers, ending in ${F.candidates} candidate boxes, each with a score.`
          : 'An edge filter, one simple way to pick out patterns such as outlines. The browser model learns its own patterns, which this page cannot show.'
      default:
        return eng
          ? `${faces.length} of ${result.faces.length} candidates reported above ${pct(D.settings.floor)} are at or above ${pct(threshold)}. Dots are the points the model marks on each face.`
          : faces.length
            ? `The browser model found ${faces.length === 1 ? 'one face' : `${faces.length} faces`} at ${pct(threshold)} confidence or higher.`
            : `The browser model found no face at ${pct(threshold)} confidence or higher.`
    }
  })()
  const source = step === 1 ? D.sources.mediapipe : step === 2 ? (eng ? D.sources.ptq : D.sources.int8) : null

  return (
    <section className="fd-steps" aria-labelledby="fd-steps-h">
      <Heading id="fd-steps-h" sub>
        Step by step
      </Heading>
      <ol className="fd-steplist" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button
              className={'fd-step' + (i === step ? ' is-on' : '')}
              aria-current={i === step ? 'step' : undefined}
              onClick={() => {
                setPlaying(false)
                setStep(i)
              }}
            >
              {i + 1}. {s}
            </button>
          </li>
        ))}
      </ol>
      <div className="fd-stepview">
        <div className="fd-steptext" aria-live="polite">
          <p>
            <span className={real ? 'fd-tag fd-tag--real' : 'fd-tag fd-tag--ill'}>{real ? 'Real data' : 'Illustration'}</span>
            <strong>{STEPS[step]}</strong>
          </p>
          <p>{text}</p>
          {step === 2 && eng && (
            <p className="fd-small">
              Cell values, top row: {patch.v
                .slice(0, 8)
                .map((b) => b - 128)
                .join(', ')}
              .
            </p>
          )}
          {source && (
            <p className="fd-src">
              How it works, from{' '}
              <a href={source.url} rel="noopener">
                {source.name}
              </a>
              {step === 2 && eng ? (
                <>
                  {' '}
                  and{' '}
                  <a href={D.sources.int8.url} rel="noopener">
                    {D.sources.int8.name}
                  </a>
                </>
              ) : null}
              .
            </p>
          )}
        </div>
        <canvas ref={cv} width={320} height={320} className="fd-stepcanvas" role="img" aria-label={`${STEPS[step]}: ${text}`} />
      </div>
      <div className="fd-row" role="group" aria-label="Step controls">
        <button className="fd-btn" onClick={() => (setPlaying(false), setStep((s) => Math.max(0, s - 1)))} disabled={step === 0}>
          Previous
        </button>
        <button
          className="fd-btn"
          onClick={() => {
            if (!playing && step === STEPS.length - 1) setStep(0)
            setPlaying(!playing)
          }}
        >
          {playing ? 'Pause' : step === STEPS.length - 1 ? 'Play again' : 'Play'}
        </button>
        <button className="fd-btn" onClick={() => (setPlaying(false), setStep((s) => Math.min(STEPS.length - 1, s + 1)))} disabled={step === STEPS.length - 1}>
          Next step
        </button>
      </div>
    </section>
  )
}
