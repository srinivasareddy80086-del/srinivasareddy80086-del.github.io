// A project's own shareable page (?project=<slug>). Plain and light like Quick View, never three.js.
// Only the sections CONTENT_UPDATE.md supports: summary, how it works, architecture, stack and linked skills.
// The Stock Market AI Assistant explains itself once: its points, diagram and four steps are merged
// into a single "How it works" section (portfolio.ts howItWorks).
import { useEffect } from 'react'
import { portfolio } from '../content/portfolio.ts'
import { PROJECT_IDS, projectBySlug } from '../content/derived.ts'
import { useStore } from '../store.ts'
import { ArchDiagram, Evidence, LinkRow } from '../ui/Slots.tsx'
import { CopyEmail, DetailList, LinkedSkills, projectHref } from '../ui/Content.tsx'
import { DEMO_HREF, ROOT } from '../route.ts'
import './quick.css'

export default function ProjectPage({ slug, canOpen3D }: { slug: string; canOpen3D: boolean }) {
  const p = portfolio
  const id = projectBySlug(slug)!
  const pr = p.projects[id]
  const other = p.projects[PROJECT_IDS.find((x) => x !== id)!]
  const openProject = useStore((s) => s.openProject)
  const go = useStore((s) => s.go)
  const how = 'howItWorks' in pr ? pr.howItWorks : null

  useEffect(() => {
    document.title = `${pr.name} · ${p.person.name}`
    window.scrollTo(0, 0)
    // A project page opened directly carries its own title in the HTML, so restore the site's.
    return () => {
      document.title = p.site.pageTitle
    }
  }, [pr.name, p.person.name, p.site.pageTitle])

  const link = (target: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    openProject(target)
  }

  return (
    <div className="qv qv-project">
      <a className="qv-skip" href="#pp-main">
        Skip to content
      </a>
      <header className="qv-top">
        <div className="qv-wrap qv-top__row">
          <span className="qv-top__name">{p.person.name}</span>
          <nav aria-label="Project page">
            <a
              href={`${ROOT}?scene=quick#projects`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return
                e.preventDefault()
                go('quick')
              }}
            >
              Quick View
            </a>
            {canOpen3D && (
              <a
                href={`${ROOT}?scene=${id === 'stockAssistant' ? 'agent-city' : 'chip-moon'}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return
                  e.preventDefault()
                  go(id === 'stockAssistant' ? 'agent-city' : 'chip-moon')
                }}
              >
                See it in 3D
              </a>
            )}
          </nav>
        </div>
      </header>

      <main id="pp-main" className="qv-wrap">
        <section className="qv-hero" aria-labelledby="pp-name">
          <p className="qv-kicker">Project</p>
          <h1 id="pp-name">{pr.name}</h1>
          <p className="qv-headline">{pr.tagline}</p>
          <p className="qv-about">{pr.summary}</p>
          {id === 'faceDetection' && (
            <p className="qv-pagelink">
              <a href={DEMO_HREF()}>Try the browser face detection demo</a>: {portfolio.faceDemo.disclaimer}
            </p>
          )}
        </section>

        {how ? (
          <section aria-labelledby="pp-how">
            <h2 id="pp-how">How it works</h2>
            {pr.video && <Evidence video={pr.video} arch={pr.architecture} title={pr.name} />}
            <p className="qv-about">{how.lead}</p>
            <ArchDiagram
              title={pr.name}
              arch={{
                caption: how.caption,
                lanes: [{ title: how.coordinator, steps: how.steps.map((s) => ({ label: s.label, detail: s.text })) }],
                notes: [],
              }}
            />
          </section>
        ) : (
          <>
            <section aria-labelledby="pp-arch">
              <h2 id="pp-arch">Architecture</h2>
              <Evidence video={pr.video} arch={pr.architecture} title={pr.name} />
            </section>

            <section aria-labelledby="pp-how">
              <h2 id="pp-how">How it works</h2>
              <DetailList items={pr.points} className="qv-details" />
            </section>
          </>
        )}

        <section aria-labelledby="pp-stack">
          <h2 id="pp-stack">Stack</h2>
          <ul className="qv-chips" aria-label="Stack">
            {pr.stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <LinkedSkills id={id} className="qv-linked" label="Linked skills" />
          <LinkRow
            className="qv-links"
            links={[
              { href: pr.repo, label: 'View code' },
              { href: pr.demo, label: 'Live demo' },
            ]}
          />
        </section>

        <section aria-labelledby="pp-more">
          <h2 id="pp-more">More</h2>
          <ul className="qv-plain">
            <li>
              Other project:{' '}
              <a href={projectHref(other.slug)} onClick={link(other.slug)}>
                {other.name}
              </a>
            </li>
            <li>
              Contact: <a href={`mailto:${p.links.email}`}>{p.links.email}</a> ·{' '}
              <a href={p.links.linkedin} target="_blank" rel="noopener noreferrer">
                LinkedIn
              </a>{' '}
              <CopyEmail className="qv-linkbtn qv-copy" doneClass="qv-copy__status" />
            </li>
          </ul>
        </section>
      </main>
      <footer className="qv-foot qv-wrap">
        <span>{p.person.name}</span>
      </footer>
    </div>
  )
}
