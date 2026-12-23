// The on-screen résumé: a plain document over any screen, with no animation.
// Works without the PDF; the download button appears only once links.resumePdf is set.
import { useEffect, useRef } from 'react'
import { portfolio } from '../content/portfolio.ts'
import { asset } from './Slots.tsx'
import { CopyEmail, DetailList } from './Content.tsx'
import { PROJECT_IDS } from '../content/derived.ts'
import { useStore } from '../store.ts'
import './resume.css'

export default function ResumeSheet({ onClose }: { onClose: () => void }) {
  const p = portfolio
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const fx = useStore((s) => s.resumeFx)

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('a[href], button')
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    document.body.classList.add('resume-open')
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('resume-open')
      prev?.focus?.()
    }
  }, [onClose])

  return (
    <div className={'resume-backdrop' + (fx ? ' is-rising' : '')} onClick={onClose}>
      <div
        className="resume-sheet"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="resume-name"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="resume-tools">
          {p.links.resumePdf && (
            <a className="resume-btn resume-btn--primary" href={asset(p.links.resumePdf)} download>
              Download PDF
            </a>
          )}
          <CopyEmail className="resume-btn" doneClass="resume-copy__status" />
          <button className="resume-btn" onClick={() => window.print()}>
            Print
          </button>
          <button className="resume-btn" ref={closeRef} onClick={onClose} aria-label="Close résumé">
            Close
          </button>
        </div>

        <header>
          <h1 id="resume-name">{p.person.name}</h1>
          <p className="resume-headline">{p.person.headline}</p>
          <p className="resume-contact">
            {p.person.location} · <a href={`mailto:${p.links.email}`}>{p.links.email}</a> ·{' '}
            <a href={p.links.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
            {p.links.github && (
              <>
                {' · '}
                <a href={p.links.github} target="_blank" rel="noopener noreferrer">
                  GitHub
                </a>
              </>
            )}
          </p>
          <p className="resume-about">{p.person.about}</p>
        </header>

        <section>
          <h2>Experience</h2>
          {p.experience.map((e) => (
            <article key={e.id} className="resume-job">
              <div className="resume-row">
                <h3>
                  {e.title}, {e.company}
                </h3>
                <span>{e.period}</span>
              </div>
              <div className="resume-loc">{e.location}</div>
              <p className="resume-summary">{e.summary}</p>
              <DetailList items={e.details} className="resume-details" />
              {e.metrics && (
                <ul>
                  {e.metrics.map((m) => (
                    <li key={m.label}>
                      {m.label}: {m.value}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </section>

        <section>
          <h2>Projects</h2>
          {PROJECT_IDS.map((id) => p.projects[id]).map((pr) => (
            <article key={pr.name} className="resume-job">
              <h3>
                {pr.name} <span className="resume-tag">· {pr.tagline}</span>
              </h3>
              <p className="resume-summary">{pr.summary}</p>
              <DetailList items={pr.points} className="resume-details" />
              <p className="resume-stack">{pr.stack.join(' · ')}</p>
            </article>
          ))}
        </section>

        <section>
          <h2>Education and certification</h2>
          <ul className="resume-plain">
            {p.education.map((ed) => (
              <li key={ed.degree}>
                {ed.degree}, {ed.school}
              </li>
            ))}
            <li>
              {p.certification.name} ({p.certification.code}). {p.certification.covers}
              {p.links.awsCredential && (
                <>
                  {' · '}
                  <a href={p.links.awsCredential} target="_blank" rel="noopener noreferrer">
                    Verify
                  </a>
                </>
              )}
            </li>
          </ul>
        </section>

        <section>
          <h2>Skills</h2>
          <dl className="resume-skills">
            {p.skills.map((s) => (
              <div key={s.group}>
                <dt>{s.group}</dt>
                <dd>{s.items.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  )
}
