// Everything drawn in HTML over the 3D world: real text, real buttons, full keyboard use.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { portfolio, type DestinationId, type ExperienceId, type RoleId } from '../content/portfolio.ts'
import { careerYears, PROOF_LABEL, proofsFor, relatedSkills, skillCount, years } from '../content/derived.ts'
import { currentRole, useStore } from '../store.ts'
import { flight } from './Ship.tsx'
import { activeStep, CITY_STEPS, useCity } from './City.tsx'
import { ALL_SKILLS, useSkills } from './Skills.tsx'
import { clock } from './layout.ts'
import { scanSound, setSound, setVolume, uiTick } from './audio.ts'
import { Evidence, LinkRow } from '../ui/Slots.tsx'
import { CopyEmail, DetailList, projectHref } from '../ui/Content.tsx'
import { stick } from './input.ts'
import DemoControls from '../demo/Controls.tsx'
import { DEMO_HREF } from '../route.ts'
import './hud.css'

const P = portfolio

/** Portrait phones, portrait tablets and tall windows: details open in a bottom sheet. Matches hud.css. */
export const COMPACT_QUERY = '(max-aspect-ratio: 1/1)'
const isCompact = () => typeof matchMedia !== 'undefined' && matchMedia(COMPACT_QUERY).matches
export const DEST_LABEL: Record<DestinationId, string> = {
  experience: 'Experience',
  'agent-city': 'Agent city',
  'chip-moon': 'Chip moon',
  skills: 'Skills',
  education: 'Education',
  contact: 'Contact',
}
// GitHub is listed only once its link is supplied.
const CONTACT_KINDS = ['Email', 'LinkedIn', ...(P.links.github ? ['GitHub'] : [])]
const DEST_HINT: Record<DestinationId, string> = {
  experience: `${P.experience.map((e) => e.short).join(', ')} · ${careerYears()}`,
  'agent-city': P.projects.stockAssistant.name,
  'chip-moon': P.projects.faceDetection.short,
  skills: `${skillCount} skills`,
  education: `${P.education[0].short} and AWS certification`,
  contact: CONTACT_KINDS.join(', '),
}
const TOUR_CAPTION: Record<DestinationId, string> = {
  experience: `Three moons for three employers: ${P.experience.map((e) => e.company).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`,
  'agent-city': `The ${P.projects.stockAssistant.name}, shown as a city where a question travels between agents.`,
  'chip-moon': P.projects.faceDetection.summary,
  skills: 'Every skill is a star. Select one to light up related skills.',
  education: `${P.education.map((e) => `${e.degree}, ${e.school}`).join('; ')}; and the AWS certification.`,
  contact: `${CONTACT_KINDS.slice(0, -1).join(', ')} and ${CONTACT_KINDS[CONTACT_KINDS.length - 1]}, beside a black hole.`,
}
const TOUR_DWELL = 3300

function TopButtons() {
  const sound = useStore((s) => s.sound)
  const volume = useStore((s) => s.volume)
  const setSoundState = useStore((s) => s.setSound)
  const setVol = useStore((s) => s.setVolume)
  const go = useStore((s) => s.go)
  const openResume = useStore((s) => s.openResume)
  return (
    <div className="hud-top" role="toolbar" aria-label="Site controls">
      <div className="hud-sound">
        <button
          className="hud-btn"
          aria-pressed={sound}
          onClick={() => {
            setSoundState(!sound)
            setSound(!sound)
          }}
        >
          <span aria-hidden="true" className={'hud-sound__icon' + (sound ? ' is-on' : '')} />
          Sound {sound ? 'on' : 'off'}
        </button>
        {sound && (
          <label className="hud-volume">
            <span className="sr-only">Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => {
                const v = Number(e.target.value)
                setVol(v)
                setVolume(v)
              }}
            />
          </label>
        )}
      </div>
      <button className="hud-btn" onClick={() => go('quick')}>
        Quick View
      </button>
      <button
        className="hud-btn hud-btn--primary"
        onClick={() => {
          uiTick()
          openResume(true, true)
        }}
      >
        Résumé
      </button>
    </div>
  )
}

function MissionOverlay() {
  const go = useStore((s) => s.go)
  return (
    <div className="mission-ui">
      <h1 className="sr-only">{P.person.name}</h1>
      <h2 className="mission-title">Who are you hiring?</h2>
      <p className="mission-sub">Pick a wormhole. Each one changes the route and the emphasis, never the facts.</p>
      <div className="mission-actions">
        <button
          className="hud-btn hud-btn--lg"
          onClick={() => {
            uiTick()
            go('explore')
          }}
        >
          Just let me explore
        </button>
      </div>
    </div>
  )
}

function Menu() {
  const role = currentRole(useStore((s) => s.role))
  const scene = useStore((s) => s.scene)
  const go = useStore((s) => s.go)
  const touch = useStore((s) => s.touch)
  const tour = useStore((s) => s.tour)
  const startTour = useStore((s) => s.startTour)
  const stopTour = useStore((s) => s.stopTour)
  const [open, setOpen] = useState(!touch && !isCompact())
  const joystick = useStore((s) => s.joystick)
  const setJoystick = useStore((s) => s.setJoystick)
  const canTouch = touch || navigator.maxTouchPoints > 0
  // A side panel opened in a small window: the menu makes way so the scene still shows between them.
  useEffect(() => {
    if (scene !== 'explore' && scene !== 'eruption' && scene !== 'mission' && !isCompact() && spaceIsShort(scene)) setOpen(false)
  }, [scene])
  return (
    <nav className={'hud-menu' + (open ? ' is-open' : '')} aria-label="Destinations">
      <button className="hud-menu__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        Destinations <span aria-hidden="true">{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <>
          <div className="hud-menu__tour">
            {tour === null ? (
              <button
                className="hud-btn hud-btn--primary hud-btn--block"
                onClick={() => {
                  uiTick()
                  startTour()
                  if (isCompact()) setOpen(false)
                }}
              >
                Play the 60-second tour
              </button>
            ) : (
              <button className="hud-btn hud-btn--block" onClick={stopTour}>
                Stop the tour
              </button>
            )}
          </div>
          <ol className="hud-menu__list">
            {role.order.map((id) => {
              const current = scene === id
              return (
                <li key={id}>
                  <button
                    className={'hud-dest' + (current ? ' is-current' : '')}
                    aria-current={current ? 'location' : undefined}
                    onClick={() => {
                      uiTick()
                      stopTour()
                      go(id, { moon: null })
                      // On a phone the menu makes way for the details sheet.
                      if (isCompact()) setOpen(false)
                    }}
                  >
                    <span className="hud-dest__name">{DEST_LABEL[id]}</span>
                    <span className="hud-dest__hint">{DEST_HINT[id]}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="hud-menu__foot">
            <button
              className="hud-link"
              onClick={() => {
                stopTour()
                flight.returnHome = true
                go('explore')
              }}
            >
              Return to start
            </button>
            <RoutePicker />
          </div>
          {canTouch && (
            <div className="hud-menu__foot">
              <button className="hud-link" aria-pressed={joystick} onClick={() => setJoystick(!joystick)}>
                On-screen joystick: {joystick ? 'on' : 'off'}
              </button>
            </div>
          )}
        </>
      )}
    </nav>
  )
}

/**
 * Menu (270px) + side panel (up to 460px) + margins leave too little scene between them, or the window is short.
 * Most places need ~320px; the skills constellation needs ~640px for its columns of names.
 */
const spaceIsShort = (scene: string) => window.innerWidth - 270 - 460 - 42 < (scene === 'skills' ? 640 : 320) || window.innerHeight < 560

/** The route can be changed at any time; it reorders places, never the facts. */
function RoutePicker() {
  const roleId = useStore((s) => s.role)
  const setRole = useStore((s) => s.setRole)
  return (
    <label className="hud-route">
      <span>Route</span>
      <select value={roleId} onChange={(e) => setRole(e.target.value as RoleId)}>
        {P.roles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function Hints() {
  const touch = useStore((s) => s.touch)
  const scene = useStore((s) => s.scene)
  const [show, setShow] = useState(() => {
    try {
      return !localStorage.getItem('hintsSeen')
    } catch {
      return true
    }
  })
  const [fading, setFading] = useState(false)
  const dismiss = () => {
    setFading(true)
    setTimeout(() => setShow(false), 1200)
    try {
      localStorage.setItem('hintsSeen', '1')
    } catch {
      /* ignore */
    }
  }
  useEffect(() => {
    if (!show) return
    const start = performance.now()
    const id = setInterval(() => {
      if (flight.touched || performance.now() - start > 14000) {
        clearInterval(id)
        dismiss()
      }
    }, 250)
    return () => clearInterval(id)
  }, [show]) // eslint-disable-line react-hooks/exhaustive-deps
  // Only over the open view: a destination panel would sit on top of it.
  if (!show || scene !== 'explore') return null
  return (
    <div className={'hud-hints' + (fading ? ' is-fading' : '')} role="note">
      {touch ? (
        <>
          <span>Tap a planet to fly there</span>
          <span>Drag to look</span>
          <span>Pinch to zoom</span>
        </>
      ) : (
        <>
          <span><kbd>W</kbd><kbd>S</kbd> speed</span>
          <span><kbd>A</kbd><kbd>D</kbd> turn</span>
          <span><kbd>R</kbd><kbd>F</kbd> climb</span>
          <span><kbd>Shift</kbd> boost</span>
          <span>Drag to steer</span>
          <span>Scroll or pinch to zoom</span>
          <span>Click a planet to fly there</span>
          <span>Fly into a meteor for a fact</span>
          <span><kbd>Esc</kbd> return</span>
        </>
      )}
      <button className="hud-hints__close" onClick={dismiss} aria-label="Hide control hints">
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  )
}

/* ---------------- panels ---------------- */

/** Swipe a bottom sheet down to close it. Only from the handle, or once its content is scrolled to the top. */
function useSwipeToClose(ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let y0 = 0
    let t0 = 0
    let dy = 0
    let dragging = false
    let fromBar = false
    const start = (e: TouchEvent) => {
      dragging = false
      if (!isCompact() || e.touches.length !== 1) return
      fromBar = !!(e.target as HTMLElement).closest('.hud-sheet__bar')
      if (!fromBar && el.scrollTop > 0) return
      y0 = e.touches[0].clientY
      t0 = performance.now()
      dy = 0
      dragging = true
    }
    const move = (e: TouchEvent) => {
      if (!dragging) return
      dy = e.touches[0].clientY - y0
      if (dy <= 0) {
        el.style.transform = ''
        // Moving up inside the content is an ordinary scroll.
        if (!fromBar) dragging = false
        return
      }
      e.preventDefault()
      el.style.transition = 'none'
      el.style.transform = `translateY(${dy}px)`
    }
    const end = () => {
      if (!dragging) return
      dragging = false
      el.style.transition = ''
      el.style.transform = ''
      const speed = dy / Math.max(1, performance.now() - t0)
      if (dy > 90 || (dy > 30 && speed > 0.5)) close.current()
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
    }
  }, [ref])
}

function Panel({ id, kicker, title, children, wide }: { id: string; kicker: ReactNode; title: string; children: ReactNode; wide?: boolean }) {
  const docked = useStore((s) => s.docked)
  const sheetOpen = useStore((s) => s.sheetOpen)
  const setSheetOpen = useStore((s) => s.setSheetOpen)
  const heading = useRef<HTMLHeadingElement>(null)
  const section = useRef<HTMLElement>(null)
  const reopen = useRef<HTMLButtonElement>(null)
  const hide = () => {
    setSheetOpen(false)
    requestAnimationFrame(() => reopen.current?.focus({ preventScroll: true }))
  }
  useSwipeToClose(section, hide)
  useEffect(() => {
    if (docked) {
      scanSound()
      if (useStore.getState().sheetOpen || !isCompact()) heading.current?.focus({ preventScroll: true })
    }
  }, [docked, title])
  return (
    <>
      <section
        ref={section}
        className={'hud-panel hud-panel--right' + (wide ? ' hud-panel--wide' : '') + (docked ? ' is-in' : ' is-arriving') + (sheetOpen ? '' : ' is-closed')}
        aria-labelledby={id}
      >
        <div className="hud-sheet__bar">
          <span className="hud-sheet__handle" aria-hidden="true" />
          <button className="hud-sheet__close" onClick={hide} aria-label={`Hide details: ${title}`}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <p className="hud-kicker">{kicker}</p>
        <h2 id={id} ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <div className="hud-panel__notice" />
        {children}
      </section>
      {!sheetOpen && (
        <button
          ref={reopen}
          className="hud-btn hud-sheet__reopen"
          onClick={() => {
            setSheetOpen(true)
            requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }))
          }}
        >
          Show details: {title}
        </button>
      )}
    </>
  )
}

function Bullets({ bullets, highlight }: { bullets: string[]; highlight: string[] }) {
  const hit = (b: string) => highlight.some((h) => b.toLowerCase().includes(h.toLowerCase()))
  const ordered = [...bullets.filter(hit), ...bullets.filter((b) => !hit(b))]
  return (
    <ul className="hud-bullets">
      {ordered.map((b) => (
        <li key={b} className={hit(b) ? 'is-highlight' : undefined}>
          {b}
        </li>
      ))}
    </ul>
  )
}

function ExperiencePanel() {
  const role = currentRole(useStore((s) => s.role))
  const moon = useStore((s) => s.moon)
  const setMoon = useStore((s) => s.setMoon)
  const go = useStore((s) => s.go)
  const job = P.experience.find((e) => e.id === moon) ?? P.experience[0]
  return (
    <Panel id="job-title" kicker={`Experience · ${job.period}`} title={job.title}>
      <JobTabs current={job.id} order={role.experienceOrder} onPick={setMoon} />
      <p className="hud-sub">
        {job.company} · {job.location}
      </p>
      <p className="hud-summary">{job.summary}</p>
      <Bullets bullets={job.highlights} highlight={role.highlight} />
      <details className="hud-more" key={job.id}>
        <summary>See full details</summary>
        <DetailList items={job.details} className="hud-details" />
      </details>
      {job.metrics && (
        <dl className="hud-metrics">
          {job.metrics.map((m) => (
            <div key={m.label}>
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="hud-panel__actions">
        <button className="hud-link" onClick={() => go('explore')}>
          Leave orbit
        </button>
      </div>
    </Panel>
  )
}

/** One button per employer; each flies to that employer's moon. */
function JobTabs({ current, order, onPick }: { current: ExperienceId; order: ExperienceId[]; onPick: (id: ExperienceId) => void }) {
  return (
    <ul className="hud-jobs" aria-label="Employers">
      {order.map((id) => {
        const e = P.experience.find((x) => x.id === id)!
        return (
          <li key={id}>
            <button
              className={'hud-job' + (id === current ? ' is-current' : '')}
              aria-current={id === current ? 'true' : undefined}
              onClick={() => {
                if (id === current) return
                uiTick()
                onPick(id)
              }}
            >
              <span className="hud-job__name">{e.short}</span>
              <span className="hud-job__when">{years(e)}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function Stack({ items }: { items: string[] }) {
  return (
    <ul className="hud-chips" aria-label="Built with">
      {items.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ul>
  )
}

function AgentCityPanel() {
  const sa = P.projects.stockAssistant
  const step = useCity((s) => s.step)
  const select = useCity((s) => s.select)
  const [auto, setAuto] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setAuto(activeStep(clock.t)), 300)
    return () => clearInterval(id)
  }, [])
  const shown = step ? CITY_STEPS.findIndex((s) => s.id === step) : auto
  return (
    <Panel id="city-title" kicker={sa.recordedRun ? 'Recorded run' : 'Illustrated example'} title={sa.name} wide>
      <p className="hud-sub">{sa.tagline}</p>
      <p className="hud-summary">{sa.summary}</p>
      <ol className="hud-steps" aria-label="How a question travels">
        {CITY_STEPS.map((s, i) => (
          <li key={s.id}>
            <button
              className={'hud-step' + (i === shown ? ' is-active' : '')}
              aria-pressed={step === s.id}
              onClick={() => select(step === s.id ? null : s.id)}
            >
              <span className="hud-step__n">{i + 1}</span> {s.label}
            </button>
          </li>
        ))}
      </ol>
      <p className="hud-step__text" aria-live="polite">
        <strong>{CITY_STEPS[shown].label}.</strong> {CITY_STEPS[shown].text}
      </p>
      {!sa.recordedRun && <p className="hud-note">The light moving between towers illustrates the flow. It is not a recording of a real run.</p>}
      <DetailList items={sa.points} className="hud-details" />
      <Evidence video={sa.video} arch={sa.architecture} title={sa.name} />
      <Stack items={sa.stack} />
      {sa.evaluation && (
        <dl className="hud-metrics">
          {sa.evaluation.map((m) => (
            <div key={m.label}>
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <LinkRow
        className="hud-links"
        linkClass="hud-link"
        links={[
          { href: sa.repo, label: 'View code' },
          { href: sa.demo, label: 'Live demo' },
        ]}
      />
      <ProjectPageLink slug={sa.slug} />
    </Panel>
  )
}

function ChipMoonPanel() {
  const fd = P.projects.faceDetection
  return (
    <Panel id="chip-title" kicker="Edge AI project" title={fd.name} wide>
      <p className="hud-sub">{fd.tagline}</p>
      <p className="hud-summary">{fd.summary}</p>
      <DetailList items={fd.points} className="hud-details" />
      <DemoLink />
      <Evidence video={fd.video} arch={fd.architecture} title={fd.name} />
      <Stack items={fd.stack} />
      <LinkRow
        className="hud-links"
        linkClass="hud-link"
        links={[
          { href: fd.repo, label: 'View code' },
          { href: fd.demo, label: 'Live demo' },
        ]}
      />
      <ProjectPageLink slug={fd.slug} />
    </Panel>
  )
}

/** Flies on to the illustrative board beside the chip moon. */
function DemoLink() {
  const go = useStore((s) => s.go)
  return (
    <p className="hud-panel__actions">
      <a
        className="hud-btn hud-btn--primary"
        href={DEMO_HREF()}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return
          e.preventDefault()
          uiTick()
          go('face-demo')
        }}
      >
        Open the face detection demo
      </a>
    </p>
  )
}

function FaceDemoPanel() {
  const go = useStore((s) => s.go)
  return (
    <Panel id="face-demo-title" kicker={P.projects.faceDetection.short} title={P.faceDemo.title} wide>
      <DemoControls turn hint="Drag the board to turn it. Tap a part to learn what it does." />
      <p className="hud-panel__actions">
        <button className="hud-link" onClick={() => go('chip-moon')}>
          Back to the chip moon
        </button>
      </p>
    </Panel>
  )
}

/** The project's own shareable page (plain HTML, no 3D). */
function ProjectPageLink({ slug }: { slug: string }) {
  const openProject = useStore((s) => s.openProject)
  return (
    <p className="hud-panel__actions">
      <a
        className="hud-link"
        href={projectHref(slug)}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return
          e.preventDefault()
          uiTick()
          openProject(slug)
        }}
      >
        Open the project page
      </a>
    </p>
  )
}

function SkillsPanel() {
  const selected = useSkills((s) => s.selected)
  const select = useSkills((s) => s.select)
  const proofs = selected ? proofsFor(selected) : []
  const related = selected ? new Set(relatedSkills(selected)) : null
  const skillButton = (s: string) => (
    <li key={s}>
      <button
        className={'hud-skill' + (s === selected ? ' is-active' : '') + (related?.has(s) ? ' is-related' : '')}
        aria-pressed={s === selected}
        onClick={() => select(s === selected ? null : s)}
      >
        {s}
      </button>
    </li>
  )
  return (
    <Panel id="skills-title" kicker="Skills constellation" title={selected ?? 'Skills'} wide>
      {selected ? (
        <div className="hud-proof" aria-live="polite">
          <p className="hud-sub">{ALL_SKILLS.find((s) => s.name === selected)?.group}</p>
          {proofs.length > 0 && (
            <>
              <p className="hud-proof__lead">Linked to</p>
              <ul className="hud-bullets">
                {proofs.map((id) => (
                  <li key={id}>{PROOF_LABEL[id]}</li>
                ))}
              </ul>
            </>
          )}
          <p className="hud-proof__lead">{proofs.length ? 'Related skills (highlighted below)' : 'Same group (highlighted below)'}</p>
          <button className="hud-link" onClick={() => select(null)}>
            Clear selection
          </button>
        </div>
      ) : (
        <p className="hud-sub">
          {skillCount} skills in {P.skills.length} groups. Select one to light up related skills.
        </p>
      )}
      <div className="hud-skillgroups">
        {P.skills.map((g) => (
          <div key={g.group} className="hud-skillgroup">
            <h3>{g.group}</h3>
            <ul>{g.items.map((s) => skillButton(s))}</ul>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function EducationPanel() {
  return (
    <Panel id="edu-title" kicker="Education station" title="Education and certification">
      <ul className="hud-edu">
        {P.education.map((e) => (
          <li key={e.degree}>
            <strong>{e.degree}</strong>
            <span>{e.school}</span>
          </li>
        ))}
        <li>
          <strong>{P.certification.name}</strong>
          <span>
            {P.certification.code}. {P.certification.covers}
            {P.links.awsCredential && (
              <>
                {' · '}
                <a className="hud-link" href={P.links.awsCredential} target="_blank" rel="noopener noreferrer">
                  Verify credential
                </a>
              </>
            )}
          </span>
        </li>
      </ul>
    </Panel>
  )
}

function ContactPanel() {
  const sound = useStore((s) => s.sound)
  return (
    <Panel id="contact-title" kicker="Contact" title={P.person.name}>
      <p className="hud-sub">
        {P.person.headline} · {P.person.location}
      </p>
      <p className="hud-summary">{P.person.about}</p>
      <ul className="hud-contact">
        <li>
          <span>Email</span>
          <a className="hud-btn hud-btn--primary" href={`mailto:${P.links.email}`}>
            {P.links.email}
          </a>
          <CopyEmail className="hud-btn hud-copy" doneClass="hud-copy__status" />
        </li>
        <li>
          <span>LinkedIn</span>
          <a className="hud-btn" href={P.links.linkedin} target="_blank" rel="noopener noreferrer">
            {P.links.linkedin.replace(/^https?:\/\/(www\.)?/, '')}
          </a>
        </li>
        {P.links.github && (
          <li>
            <span>GitHub</span>
            <a className="hud-btn" href={P.links.github} target="_blank" rel="noopener noreferrer">
              {P.links.github.replace(/^https?:\/\//, '')}
            </a>
          </li>
        )}
      </ul>
      {sound && P.audio.blackHole && <p className="hud-credit">{P.audioCredits.blackHole}</p>}
    </Panel>
  )
}

function FactPanel() {
  const fact = useStore((s) => s.fact)
  const facts = useStore((s) => s.facts)
  const clear = useStore((s) => s.clearFact)
  useEffect(() => {
    if (fact === null) return
    const id = setTimeout(clear, 8000)
    return () => clearTimeout(id)
  }, [fact, clear])
  if (fact === null) return null
  return (
    <div className="hud-fact" role="status">
      <p className="hud-kicker">
        Meteor fact · {facts.length} of {P.meteorFacts.length} found
      </p>
      <p className="hud-fact__text">{P.meteorFacts[fact]}</p>
      <button className="hud-link" onClick={clear}>
        Close
      </button>
    </div>
  )
}

function Tour() {
  const tour = useStore((s) => s.tour)
  const scene = useStore((s) => s.scene)
  const docked = useStore((s) => s.docked)
  const role = currentRole(useStore((s) => s.role))
  const go = useStore((s) => s.go)
  const setStep = useStore((s) => s.setTourStep)
  const stop = useStore((s) => s.stopTour)
  const stops = role.order
  useEffect(() => {
    if (tour === null) return
    if (scene !== stops[tour]) go(stops[tour], { moon: null })
  }, [tour]) // eslint-disable-line react-hooks/exhaustive-deps
  // Taking the controls (or picking another place) ends the tour.
  useEffect(() => {
    if (tour !== null && scene !== stops[tour]) stop()
  }, [scene]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (tour === null || !docked || scene !== stops[tour]) return
    const id = setTimeout(() => {
      if (tour + 1 < stops.length) setStep(tour + 1)
      else stop()
    }, TOUR_DWELL)
    return () => clearTimeout(id)
  }, [tour, docked, scene]) // eslint-disable-line react-hooks/exhaustive-deps
  if (tour === null) return null
  const id = stops[tour]
  return (
    <div className="hud-tour" role="status" aria-live="polite">
      <span className="hud-kicker">
        Tour · {tour + 1} of {stops.length} · {DEST_LABEL[id]}
      </span>
      <span>{TOUR_CAPTION[id]}</span>
      <button className="hud-link" onClick={stop}>
        Stop
      </button>
    </div>
  )
}

/** Optional on-screen joystick (touch screens; turned on from the Destinations menu). */
function Joystick() {
  const on = useStore((s) => s.joystick)
  const scene = useStore((s) => s.scene)
  const knob = useRef<HTMLSpanElement>(null)
  const reset = () => {
    stick.x = stick.y = 0
    stick.active = false
    if (knob.current) knob.current.style.transform = ''
  }
  useEffect(() => reset, [])
  if (!on || scene === 'eruption' || scene === 'mission') return null
  const R = 44
  const aim = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    let x = e.clientX - (r.left + r.width / 2)
    let y = e.clientY - (r.top + r.height / 2)
    const m = Math.hypot(x, y)
    if (m > R) {
      x *= R / m
      y *= R / m
    }
    stick.x = x / R
    stick.y = y / R
    stick.active = true
    if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`
  }
  return (
    <div
      className="hud-stick"
      aria-hidden="true"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        aim(e)
      }}
      onPointerMove={(e) => stick.active && aim(e)}
      onPointerUp={reset}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
    >
      <span ref={knob} className="hud-stick__knob" />
    </div>
  )
}

/** Frames stayed slow at the lowest quality: offer Quick View once. */
function SlowOffer() {
  const on = useStore((s) => s.slowOffer)
  const go = useStore((s) => s.go)
  const setSlowOffer = useStore((s) => s.setSlowOffer)
  const [dismissed, setDismissed] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const [spot, setSpot] = useState<Spot | null>(null)
  const shown = on && !dismissed
  useEffect(() => {
    if (!shown) return
    // Panels open and close, the menu folds, the sheet slides and the window turns: look again often.
    const place = () => {
      const next = findSpot(box.current)
      setSpot((prev) => (sameSpot(prev, next) ? prev : next))
    }
    place()
    const timer = setInterval(place, 250)
    addEventListener('resize', place)
    return () => {
      clearInterval(timer)
      removeEventListener('resize', place)
    }
  }, [shown])
  if (!shown) return null
  const body = (
    <>
      <span>This device is drawing the 3D scene slowly.</span>
      <button className="hud-btn hud-btn--primary" onClick={() => go('quick')}>
        Switch to Quick View
      </button>
      <button
        className="hud-link"
        onClick={() => {
          setDismissed(true)
          setSlowOffer(false)
        }}
      >
        Keep 3D
      </button>
    </>
  )
  const inPanel = spot?.kind === 'panel' ? document.querySelector('.hud-panel:not(.is-closed) .hud-panel__notice') : null
  return (
    <>
      {/* The floating notice; while it has no free space it stays hidden and is only measured. */}
      <div
        ref={box}
        className="hud-slow"
        role={inPanel ? undefined : 'status'}
        aria-hidden={inPanel ? true : undefined}
        style={
          spot?.kind === 'float'
            ? { left: spot.left, top: spot.top, width: spot.width }
            : { visibility: 'hidden', pointerEvents: 'none' }
        }
      >
        {body}
      </div>
      {inPanel &&
        createPortal(
          <div className="hud-slow hud-slow--inline" role="status">
            {body}
          </div>,
          inPanel,
        )}
    </>
  )
}

type Spot = { kind: 'float'; left: number; top: number; width: number } | { kind: 'panel' }
const sameSpot = (a: Spot | null, b: Spot) =>
  !!a && a.kind === b.kind && (a.kind === 'panel' || (b.kind === 'float' && a.left === b.left && a.top === b.top && a.width === b.width))

/**
 * Finds free space for the slow-device notice that touches no panel, menu or other control.
 * Tries the gap between the menu and the panel, then the full width below the name; if neither
 * is free, the notice goes inside the open panel.
 */
function findSpot(el: HTMLDivElement | null): Spot {
  if (!el) return { kind: 'panel' }
  const vw = innerWidth
  const vh = innerHeight
  const GAP = 12
  const rect = (sel: string) => {
    const n = document.querySelector(sel)
    if (!n) return null
    const r = n.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden' ? r : null
  }
  const menu = rect('.hud-menu')
  const panel = rect('.hud-panel:not(.is-closed)')
  const id = rect('.hud-id')
  const top = rect('.hud-top')
  const others = ['.hud-sheet__reopen', '.hud-tour', '.hud-fact', '.hud-hints', '.hud-stick'].map(rect)
  const obstacles = [menu, panel, id, top, ...others].filter((r): r is DOMRect => !!r)
  const below = (rs: (DOMRect | null)[], l: number, r: number) =>
    Math.max(0, ...rs.filter((x): x is DOMRect => !!x && x.right > l && x.left < r).map((x) => x.bottom)) + GAP
  const fits = (left: number, topPx: number, width: number) => {
    Object.assign(el.style, { left: `${left}px`, top: `${topPx}px`, width: `${width}px` })
    const b = el.getBoundingClientRect()
    if (b.bottom > vh - GAP || b.right > vw - 4 || b.left < 4) return false
    return !obstacles.some((o) => b.left < o.right + 4 && b.right > o.left - 4 && b.top < o.bottom + 4 && b.bottom > o.top - 4)
  }
  const tries: [number, number][] = []
  // 1. The column between a menu on the left and a panel on the right.
  const l1 = menu && menu.left < vw / 2 && menu.top < vh / 2 ? menu.right + GAP : GAP
  const r1 = panel && panel.left > vw / 2 ? panel.left - GAP : vw - GAP
  tries.push([l1, r1])
  // 2. The whole width (phones: below the name, above the bottom sheet).
  tries.push([GAP, vw - GAP])
  for (const [l, r] of tries) {
    const width = Math.min(r - l, 640)
    if (width < 260) continue
    const left = Math.round(l + (r - l - width) / 2)
    const topPx = Math.round(below([id, top], left, left + width))
    if (fits(left, topPx, width)) return { kind: 'float', left, top: topPx, width }
  }
  return { kind: 'panel' }
}

function FactCount() {
  const facts = useStore((s) => s.facts)
  const scene = useStore((s) => s.scene)
  if (scene !== 'explore' || facts.length === 0) return null
  return (
    <div className="hud-factcount">
      Facts found: {facts.length} of {P.meteorFacts.length}
    </div>
  )
}

function Toast() {
  const toast = useStore((s) => s.toast)
  if (!toast) return null
  return (
    <div className="hud-toast" role="status">
      {toast}
    </div>
  )
}

export default function Hud() {
  const scene = useStore((s) => s.scene)
  const go = useStore((s) => s.go)
  const setMoon = useStore((s) => s.setMoon)
  const resume = useStore((s) => s.resume)

  // Esc: close a moon panel, leave orbit, or fly back to the start.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || resume) return
      const st = useStore.getState()
      if (st.scene === 'eruption' || st.scene === 'mission') return
      st.stopTour()
      if (st.fact !== null) st.clearFact()
      else if (st.scene !== 'explore') go('explore')
      else flight.returnHome = true
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, setMoon, resume])

  // Where the name box ends, so short landscape screens can start the menu below it (hud.css).
  const nameBox = useRef<HTMLDivElement>(null)
  const hudRoot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = nameBox.current
    const root = hudRoot.current
    if (!box || !root) return
    const mark = () => root.style.setProperty('--id-bottom', `${Math.ceil(box.getBoundingClientRect().bottom)}px`)
    mark()
    const ro = new ResizeObserver(mark)
    ro.observe(box)
    addEventListener('resize', mark)
    return () => {
      ro.disconnect()
      removeEventListener('resize', mark)
    }
  }, [scene])

  return (
    <div className="hud" ref={hudRoot}>
      <TopButtons />
      {/* The opening screen itself is drawn by App (ui/Opening.tsx), before and during the eruption. */}
      {scene === 'eruption' ? null : scene === 'mission' ? (
        <MissionOverlay />
      ) : (
        <>
          <div className="hud-id" ref={nameBox}>
            <span className="hud-id__name">{P.person.name}</span>
            <span className="hud-id__role">{P.person.headline}</span>
          </div>
          <Menu />
          <Hints />
          {scene === 'experience' && <ExperiencePanel />}
          {scene === 'agent-city' && <AgentCityPanel />}
          {scene === 'chip-moon' && <ChipMoonPanel />}
          {scene === 'face-demo' && <FaceDemoPanel />}
          {scene === 'skills' && <SkillsPanel />}
          {scene === 'education' && <EducationPanel />}
          {scene === 'contact' && <ContactPanel />}
          <Tour />
          <FactPanel />
          <FactCount />
          <Joystick />
          <SlowOffer />
          <Toast />
        </>
      )}
    </div>
  )
}
