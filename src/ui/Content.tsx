// Small text blocks shared by the 3D panels, Quick View, project pages and the résumé.
// Plain HTML only: Quick View and project pages must never pull in three.js.
import { useEffect, useRef, useState } from 'react'
import type { Detail, ProofId } from '../content/portfolio.ts'
import { portfolio } from '../content/portfolio.ts'
import { projectPath } from '../route.ts'

/** "Heading: text" lines, the full detail of a job or a project's points. */
export function DetailList({ items, className = 'details' }: { items: Detail[]; className?: string }) {
  return (
    <ul className={className}>
      {items.map((d) => (
        <li key={d.heading}>
          <strong>{d.heading}:</strong> {d.text}
        </li>
      ))}
    </ul>
  )
}

/** The skills the file's connections list links to a job, project or the certification. */
export function LinkedSkills({ id, className = 'linked-skills', label = 'Skills' }: { id: ProofId; className?: string; label?: string }) {
  const items = portfolio.connections[id] ?? []
  if (!items.length) return null
  return (
    <p className={className}>
      <strong>{label}:</strong> {items.join(', ')}
    </p>
  )
}

/** A project's own page, e.g. /projects/stock-market-ai-assistant/ (under the site's root). */
export const projectHref = (slug: string) => projectPath(slug)

/** Copies the email address and says so, in words a screen reader also hears. */
export function CopyEmail({ className, doneClass = 'copy-done' }: { className: string; doneClass?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const email = portfolio.links.email
  const copy = async () => {
    let ok = false
    try {
      await navigator.clipboard.writeText(email)
      ok = true
    } catch {
      // Older browsers and some embedded views: fall back to a hidden text field.
      const t = document.createElement('textarea')
      t.value = email
      t.setAttribute('readonly', '')
      t.style.cssText = 'position:fixed;opacity:0;pointer-events:none'
      document.body.appendChild(t)
      t.select()
      try {
        ok = document.execCommand('copy')
      } catch {
        ok = false
      }
      t.remove()
    }
    setState(ok ? 'done' : 'failed')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState('idle'), 3000)
  }
  return (
    <>
      <button type="button" className={className} onClick={copy}>
        {state === 'done' ? 'Email copied' : 'Copy email'}
      </button>
      <span className={doneClass} role="status" aria-live="polite">
        {state === 'done' ? `Copied ${email} to the clipboard.` : state === 'failed' ? `Could not copy. The address is ${email}.` : ''}
      </span>
    </>
  )
}
