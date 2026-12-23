// Development only: lists every empty content slot.
import { useState } from 'react'
import { portfolio } from '../content/portfolio.ts'
import { listSlots } from '../content/slots.ts'

export default function DevSlots() {
  const [open, setOpen] = useState(false)
  const empty = listSlots(portfolio).filter((s) => !s.filled)
  return (
    <div data-dev-slots
      style={{
        position: 'fixed', left: 8, bottom: 8, zIndex: 9999, font: '12px/1.4 ui-monospace, monospace',
        background: 'rgba(0,0,0,0.85)', color: '#eaf0fa', border: '1px solid #444', borderRadius: 4, maxWidth: 300,
      }}
    >
      <button
        onClick={() => setOpen(!open)}
        style={{ all: 'unset', cursor: 'pointer', padding: '4px 8px', display: 'block' }}
        aria-expanded={open}
      >
        DEV · {empty.length} empty slots {open ? '▾' : '▸'}
      </button>
      {open && (
        <ul style={{ margin: 0, padding: '0 8px 8px 22px', maxHeight: 260, overflow: 'auto' }}>
          {empty.map((s) => (
            <li key={s.path}>{s.path}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
