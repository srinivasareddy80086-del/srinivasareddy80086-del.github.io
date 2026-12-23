// Placeholder-aware building blocks. When a slot in portfolio.ts is filled,
// these turn into the finished component by themselves.
import type { Architecture, VideoSlot } from '../content/portfolio.ts'
import { ROOT } from '../route.ts'

export const asset = (path: string) => (/^(https?:|data:)/.test(path) ? path : ROOT + path)

export function Video({ video, title, art }: { video: VideoSlot | null; title: string; art: 'city' | 'chip' | 'space' }) {
  if (!video)
    return (
      <div className="transmission" data-art={art} role="img" aria-label={`${title}: video coming soon`}>
        <div className="transmission__inner">
          <div className="transmission__bars" aria-hidden="true">
            <span /><span /><span /><span />
          </div>
          <div className="transmission__label">Transmission incoming</div>
          <div className="transmission__sub">{title} video</div>
        </div>
      </div>
    )
  return (
    <figure style={{ margin: 0 }}>
      <video className="media-video" controls preload="none" poster={asset(video.poster)} aria-describedby={undefined}>
        <source src={asset(video.src)} />
        {video.captions && <track kind="captions" src={asset(video.captions)} srcLang="en" label="English" default />}
      </video>
      <figcaption className="sr-only">{video.description}</figcaption>
    </figure>
  )
}

/** A labeled box-and-arrow diagram of how a project works. Real HTML text, readable by screen readers. */
export function ArchDiagram({ arch, title }: { arch: Architecture; title: string }) {
  return (
    <figure className={'arch' + (arch.lanes.length > 1 ? ' arch--lanes' : '')} aria-label={`${title}: architecture`}>
      <figcaption className="arch__cap">{arch.caption}</figcaption>
      <div className="arch__lanes">
        {arch.lanes.map((lane) => (
          <div key={lane.title} className="arch__lane">
            <p className="arch__lane-title">{lane.title}</p>
            <ol className="arch__steps">
              {lane.steps.map((st) => (
                <li key={st.label} className={'arch__step' + (st.io ? ' is-io' : '')}>
                  <span className="arch__label">{st.label}</span>
                  {st.detail && <span className="arch__detail">{st.detail}</span>}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      {arch.notes.length > 0 && (
        <ul className="arch__notes">
          {arch.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </figure>
  )
}

/** The video once it is supplied; until then, the project's architecture diagram. */
export function Evidence({ video, arch, title }: { video: VideoSlot | null; arch: Architecture; title: string }) {
  return video ? <Video video={video} title={title} art="space" /> : <ArchDiagram arch={arch} title={title} />
}

/**
 * A row of optional links. Links that are not supplied are left out entirely,
 * and when none are supplied the row is not rendered, so the layout closes up.
 */
export function LinkRow({ links, className, linkClass }: { links: { href: string | null; label: string }[]; className: string; linkClass?: string }) {
  const set = links.filter((l): l is { href: string; label: string } => !!l.href)
  if (!set.length) return null
  return (
    <p className={className}>
      {set.map((l) => (
        <a key={l.label} className={linkClass} href={l.href} target="_blank" rel="noopener noreferrer">
          {l.label}
        </a>
      ))}
    </p>
  )
}
