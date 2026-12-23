// Quick View: a plain, fast, light HTML page with everything on it.
// It must never import three.js or anything from src/world.
import { useEffect } from 'react'
import { portfolio } from '../content/portfolio.ts'
import { currentRole, useStore } from '../store.ts'
import { PROJECT_IDS, proofLine } from '../content/derived.ts'
import { Evidence, LinkRow } from '../ui/Slots.tsx'
import { CopyEmail, DetailList, LinkedSkills, projectHref } from '../ui/Content.tsx'
import './quick.css'
import { DEMO_HREF, ROOT } from '../route.ts'

export default function QuickView({
  canOpen3D,
  onOpen3D,
  notice,
}: {
  canOpen3D: boolean
  onOpen3D: () => void
  /** Why Quick View opened first, if it was chosen for the visitor */
  notice: 'device' | 'connection' | null
}) {
  const p = portfolio
  const openResume = useStore((s) => s.openResume)
  const roleId = useStore((s) => s.role)
  const role = currentRole(roleId)
  const openProject = useStore((s) => s.openProject)
  const jobs = role.experienceOrder.map((id) => p.experience.find((e) => e.id === id)!)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="qv">
      <a className="qv-skip" href="#qv-main">
        Skip to content
      </a>
      <header className="qv-top">
        <div className="qv-wrap qv-top__row">
          <span className="qv-top__name">{p.person.name}</span>
          <nav aria-label="Quick View">
            <a href="#experience">Experience</a>
            <a href="#projects">Projects</a>
            <a href="#skills">Skills</a>
            <a href="#education">Education</a>
            <a href="#contact">Contact</a>
          </nav>
        </div>
      </header>

      <main id="qv-main" className="qv-wrap">
        {notice && canOpen3D && (
          <aside className="qv-notice" aria-label="About this view">
            <p>
              {notice === 'connection' ? 'Your connection looks slow' : 'This device may struggle with real-time 3D'}, so the site opened in Quick View.
              Everything is here. The 3D experience is still available and downloads about 1.5 MB.
            </p>
            <button className="qv-btn qv-btn--primary" onClick={onOpen3D}>
              Open the 3D experience
            </button>
          </aside>
        )}
        <section className="qv-hero" aria-labelledby="qv-name">
          <h1 id="qv-name">{p.person.name}</h1>
          <p className="qv-headline">{p.person.headline}</p>
          <ul className="qv-proof" aria-label="In brief">
            {proofLine.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <p className="qv-about">{p.person.about}</p>
          <p className="qv-meta">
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
          <div className="qv-actions">
            <button className="qv-btn qv-btn--primary" onClick={() => openResume(true)}>
              View résumé
            </button>
            <CopyEmail className="qv-btn" doneClass="qv-copy__status" />
            {p.links.resumePdf && (
              <a className="qv-btn" href={ROOT + p.links.resumePdf} download>
                Download PDF
              </a>
            )}
            {canOpen3D && (
              <button className="qv-btn" onClick={onOpen3D}>
                Open the 3D experience
              </button>
            )}
          </div>
        </section>

        <section id="experience" aria-labelledby="h-exp">
          <h2 id="h-exp">Experience</h2>
          <div className="qv-list">
            {jobs.map((e) => (
              <article key={e.id} className="qv-card">
                <div className="qv-card__head">
                  <h3>
                    {e.title} <span className="qv-at">· {e.company}</span>
                  </h3>
                  <span className="qv-when">
                    {e.period} · {e.location}
                  </span>
                </div>
                <p className="qv-summary">{e.summary}</p>
                <h4 className="qv-sub">Highlights</h4>
                <ul>
                  {e.highlights.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
                <h4 className="qv-sub">Full details</h4>
                <DetailList items={e.details} className="qv-details" />
                <LinkedSkills id={e.id} className="qv-linked" />
                {e.metrics && (
                  <dl className="qv-metrics">
                    {e.metrics.map((m) => (
                      <div key={m.label}>
                        <dt>{m.label}</dt>
                        <dd>{m.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </article>
            ))}
          </div>
        </section>

        <section id="projects" aria-labelledby="h-proj">
          <h2 id="h-proj">Projects</h2>
          <div className="qv-projects">
            {PROJECT_IDS.map((id) => {
              const pr = p.projects[id]
              return (
                <article key={id} className="qv-card">
                  <h3>{pr.name}</h3>
                  <p className="qv-tag">{pr.tagline}</p>
                  <p className="qv-summary">{pr.summary}</p>
                  <Evidence video={pr.video} arch={pr.architecture} title={pr.name} />
                  <DetailList items={pr.points} className="qv-details" />
                  <ul className="qv-chips" aria-label="Stack">
                    {pr.stack.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  <LinkedSkills id={id} className="qv-linked" />
                  {'evaluation' in pr && pr.evaluation && (
                    <dl className="qv-metrics">
                      {pr.evaluation.map((m) => (
                        <div key={m.label}>
                          <dt>{m.label}</dt>
                          <dd>{m.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <LinkRow
                    className="qv-links"
                    links={[
                      { href: pr.repo, label: 'View code' },
                      { href: pr.demo, label: 'Live demo' },
                    ]}
                  />
                  <p className="qv-pagelink">
                    <a
                      href={projectHref(pr.slug)}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey) return
                        e.preventDefault()
                        openProject(pr.slug)
                      }}
                    >
                      Open the project page
                    </a>
                    {id === 'faceDetection' && (
                      <>
                        {' · '}
                        <a href={DEMO_HREF()}>Try the browser face detection demo</a>
                      </>
                    )}
                  </p>
                </article>
              )
            })}
          </div>
        </section>

        <section id="skills" aria-labelledby="h-skills">
          <h2 id="h-skills">Skills</h2>
          <dl className="qv-skills">
            {p.skills.map((s) => (
              <div key={s.group}>
                <dt>{s.group}</dt>
                <dd>{s.items.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="education" aria-labelledby="h-edu">
          <h2 id="h-edu">Education and certification</h2>
          <ul className="qv-plain">
            {p.education.map((e) => (
              <li key={e.degree}>
                <strong>{e.degree}</strong>, {e.school}
              </li>
            ))}
            <li>
              <strong>{p.certification.name}</strong> ({p.certification.code}). {p.certification.covers}
              <LinkedSkills id="aws" className="qv-linked" />
              {p.links.awsCredential && (
                <>
                  {' · '}
                  <a href={p.links.awsCredential} target="_blank" rel="noopener noreferrer">
                    Verify credential
                  </a>
                </>
              )}
            </li>
          </ul>
        </section>

        <section id="contact" aria-labelledby="h-contact">
          <h2 id="h-contact">Contact</h2>
          <ul className="qv-plain qv-contact">
            <li>
              Email: <a href={`mailto:${p.links.email}`}>{p.links.email}</a> <CopyEmail className="qv-linkbtn qv-copy" doneClass="qv-copy__status" />
            </li>
            <li>
              LinkedIn:{' '}
              <a href={p.links.linkedin} target="_blank" rel="noopener noreferrer">
                {p.links.linkedin.replace(/^https?:\/\/(www\.)?/, '')}
              </a>
            </li>
            {p.links.github && (
              <li>
                GitHub:{' '}
                <a href={p.links.github} target="_blank" rel="noopener noreferrer">
                  {p.links.github.replace(/^https?:\/\//, '')}
                </a>
              </li>
            )}
          </ul>
        </section>
      </main>
      <footer className="qv-foot qv-wrap">
        <div>
          <span>{p.person.name}</span>
          <p className="qv-credits">
            Sound effects by Kenney (CC0). {p.audioCredits.blackHole}
          </p>
        </div>
        {canOpen3D && (
          <button className="qv-linkbtn" onClick={onOpen3D}>
            Open the 3D experience
          </button>
        )}
      </footer>
    </div>
  )
}
