// "See a tiny version": the visitor's image at smaller and smaller sizes, to show how much detail
// is lost. The browser model really runs again on each size; nothing here is made up.
import { useEffect, useState } from 'react'
import { shownFaces, useDemo, type DemoResult } from './state.ts'

type Src = HTMLImageElement | HTMLCanvasElement
const WIDTHS = [128, 64, 32, 16]
const sizeOf = (s: Src) => (s instanceof HTMLImageElement ? [s.naturalWidth, s.naturalHeight] : [s.width, s.height])

interface Small {
  width: number
  height: number
  url: string
  result: DemoResult | null
}

export default function Tiny({ src }: { src: Src }) {
  const threshold = useDemo((s) => s.threshold)
  const [smalls, setSmalls] = useState<Small[]>([])
  useEffect(() => {
    let live = true
    const [w, h] = sizeOf(src)
    const list = WIDTHS.map((tw) => {
      const c = document.createElement('canvas')
      c.width = tw
      c.height = Math.max(1, Math.round((h / w) * tw))
      const g = c.getContext('2d')!
      g.imageSmoothingQuality = 'high'
      g.drawImage(src, 0, 0, c.width, c.height)
      return c
    })
    setSmalls(list.map((c) => ({ width: c.width, height: c.height, url: c.toDataURL(), result: null })))
    void (async () => {
      const { detectFaces } = await import('./detector.ts')
      for (let i = 0; i < list.length; i++) {
        const c = list[i]
        const { faces, ms } = await detectFaces(c)
        if (!live) return
        setSmalls((s) => s.map((x, j) => (j === i ? { ...x, result: { source: 'camera', faces, width: c.width, height: c.height, ms } } : x)))
        await new Promise((r) => setTimeout(r, 0))
      }
    })()
    return () => {
      live = false
    }
  }, [src])
  return (
    <div className="fd-tiny">
      <p className="fd-small">Smaller images keep less detail. The browser model ran again on each size:</p>
      <ul className="fd-tinylist">
        {smalls.map((s) => {
          const n = shownFaces(s.result, threshold)
          return (
            <li key={s.width}>
              <img src={s.url} alt="" width={s.width} height={s.height} />
              <span>
                {s.width} × {s.height} pixels:{' '}
                {!s.result
                  ? 'checking…'
                  : n.length
                    ? `${n.length === 1 ? 'one face' : `${n.length} faces`} (${n.map((f) => `${Math.round(f.score * 100)}%`).join(', ')})`
                    : 'no face found'}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
