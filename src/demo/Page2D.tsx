// The demo's own page for weak devices, slow connections and browsers without 3D: the simple
// 2D board beside the controls (stacked on narrow screens). No three.js is loaded here.
import { useEffect } from 'react'
import { portfolio } from '../content/portfolio.ts'
import { ROOT } from '../route.ts'
import Board2D from './Board2D.tsx'
import Controls from './Controls.tsx'

const P = portfolio

export default function Page2D({ canOpen3D, onOpen3D }: { canOpen3D: boolean; onOpen3D: () => void }) {
  useEffect(() => {
    document.title = `${P.faceDemo.title} · ${P.person.name}`
    return () => {
      document.title = P.site.pageTitle
    }
  }, [])
  return (
    <div className="fd-page">
      <header className="fd-page__top">
        <a className="fd-page__name" href={ROOT}>
          {P.person.name}
        </a>
        <nav className="fd-page__nav" aria-label="Site">
          <a href={`${ROOT}projects/${P.projects.faceDetection.slug}/`}>Project page</a>
          <a href={`${ROOT}?scene=quick`}>Quick View</a>
          {canOpen3D && (
            <button className="fd-btn" onClick={onOpen3D}>
              Open the 3D board
            </button>
          )}
        </nav>
      </header>
      <main className="fd-page__grid" id="main">
        <div className="fd-page__board">
          <p className="fd-page__kicker">{P.projects.faceDetection.short}</p>
          <h1>{P.faceDemo.title}</h1>
          <Board2D />
          <p className="fd-small">Simple 2D board. Select a part to learn what it does.</p>
        </div>
        <div className="fd-page__panel">
          <Controls level={2} />
        </div>
      </main>
    </div>
  )
}
