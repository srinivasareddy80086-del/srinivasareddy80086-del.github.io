// The opening screen: name, headline and proof at once; the role choice is optional and never
// blocks the way in. It is in the main bundle and stays the same element for the whole opening:
// it shows while the 3D world loads, and the eruption then only moves the name into place.
import { useEffect, useRef, useState } from 'react'
import { portfolio as P, type RoleId } from '../content/portfolio.ts'
import { proofLine } from '../content/derived.ts'
import { useStore } from '../store.ts'
import { useEruption } from './eruptionState.ts'
import { measureNameBox, NAME_FONT, nameBox, nameScreen, sampleWidth, type NameBox } from './nameBox.ts'
import '../styles/opening.css'


function OpeningView({ name, settled, erupting, onAction }: {
  name: NameBox | null
  settled: boolean
  erupting: boolean
  /** Called before every choice, e.g. for the interface sound */
  onAction?: () => void
}) {
  const go = useStore((s) => s.go)
  const setRole = useStore((s) => s.setRole)
  const enter = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    enter.current?.focus({ preventScroll: true })
  }, [])
  const enterAs = (role?: RoleId) => {
    onAction?.()
    if (role) setRole(role)
    go('explore')
  }
  // The printed name sits exactly where the particles settle, then hands over to them. Until the
  // font has loaded, the same lines sit at the same height in an estimated size.
  const pending = name ? null : nameScreen(innerWidth, innerHeight)
  const bodyTop = name ? name.centerY + (name.lineHeightPx * name.lines.length) / 2 + 12 : null
  return (
    <div className="opening">
      <h1
        className={'opening-name' + (erupting ? ' is-erupting' : '') + (settled ? ' is-settled' : '') + (name ? '' : ' is-pending')}
        style={name ? { top: name.centerY, fontSize: name.fontPx, lineHeight: `${name.lineHeightPx}px` } : { top: pending!.centerY }}
      >
        {(name?.lines ?? pending!.lines).map((l, i, all) => (
          <span key={l}>{l}{i < all.length - 1 ? ' ' : ''}</span>
        ))}
      </h1>
      <div className="opening-body" style={bodyTop !== null ? { top: bodyTop } : undefined}>
        <p className="opening-headline">{P.person.headline}</p>
        <ul className="opening-proof" aria-label="In brief">
          {proofLine.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <div className="opening-actions">
          <button
            ref={enter}
            className="hud-btn hud-btn--primary hud-btn--lg"
            onClick={(e) => {
              e.stopPropagation()
              enterAs()
            }}
          >
            Enter the 3D system
          </button>
          <button
            className="hud-btn hud-btn--light hud-btn--lg"
            onClick={(e) => {
              e.stopPropagation()
              onAction?.()
              go('quick')
            }}
          >
            Open Quick View
          </button>
        </div>
        <div className="opening-roles" role="group" aria-labelledby="opening-roles-label">
          <span id="opening-roles-label" className="opening-roles__label">
            Optional: start on the route for
          </span>
          <ul>
            {P.roles.map((r) => (
              <li key={r.id}>
                <button
                  className="hud-btn opening-role"
                  onClick={(e) => {
                    e.stopPropagation()
                    enterAs(r.id)
                  }}
                >
                  {r.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

/** The opening screen over the 3D world. Its name box comes from the eruption once that has
 *  measured it, and until then from the same calculation here, so nothing moves on hand-over. */
export function OpeningLayer({ onAction }: { onAction?: () => void }) {
  const erupted = useEruption((s) => s.name)
  const settled = useEruption((s) => s.settled)
  const erupting = useEruption((s) => s.t > 0)
  const [box, setBox] = useState<NameBox | null>(() => {
    // On a repeat visit the font is usually ready, so the name is placed on the first paint.
    if (!document.fonts?.check(NAME_FONT)) return null
    const cw = sampleWidth(nameScreen(innerWidth, innerHeight).lines)
    return cw ? nameBox(innerWidth, innerHeight, cw) : null
  })
  useEffect(() => {
    let alive = true
    const measure = () => measureNameBox(innerWidth, innerHeight).then((b) => alive && setBox(b))
    measure()
    addEventListener('resize', measure)
    return () => {
      alive = false
      removeEventListener('resize', measure)
    }
  }, [])
  return (
    <div className="world opening-layer">
      <OpeningView name={erupted ?? box} settled={settled} erupting={erupting} onAction={onAction} />
    </div>
  )
}
