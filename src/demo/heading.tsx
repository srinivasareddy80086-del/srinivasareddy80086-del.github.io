// Heading levels for the demo: h3 inside the 3D panel (under its h2), h2 on the 2D page (under its h1).
import { createContext, useContext, type ReactNode } from 'react'

export const HeadingLevel = createContext(3)

/** A section heading; sub puts it one level below the current sections. */
export function H({ id, sub = false, children }: { id?: string; sub?: boolean; children: ReactNode }) {
  const level = Math.min(6, useContext(HeadingLevel) + (sub ? 1 : 0))
  const Tag = `h${level}` as 'h2'
  return (
    <Tag id={id} className="fd-h">
      {children}
    </Tag>
  )
}
