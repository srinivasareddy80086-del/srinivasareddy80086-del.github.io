// The simple 2D board for weak devices and slow connections: the same parts, screen and status
// light as the 3D board, drawn in SVG. Each part is a button.
import type { KeyboardEvent } from 'react'
import { portfolio, type BoardPartId } from '../content/portfolio.ts'
import { screenText, useDemo } from './state.ts'

const NAME = Object.fromEntries(portfolio.faceDemo.parts.map((p) => [p.id, p.name])) as Record<BoardPartId, string>

/** pad: a larger invisible tap area, so small parts stay at least 44px on a phone */
function Hit({ id, x, y, w, h, pad, children }: { id: BoardPartId; x: number; y: number; w: number; h: number; pad?: [number, number, number, number]; children?: React.ReactNode }) {
  const part = useDemo((s) => s.part)
  const setPart = useDemo((s) => s.setPart)
  const toggle = () => setPart(part === id ? null : id)
  return (
    <g
      data-part={id}
      className={part === id ? 'is-on' : ''}
      role="button"
      tabIndex={0}
      aria-pressed={part === id}
      aria-label={NAME[id]}
      onClick={toggle}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          toggle()
        }
      }}
    >
      {children}
      {pad && <rect className="fd-pad" x={pad[0]} y={pad[1]} width={pad[2]} height={pad[3]} />}
      <rect className="fd-hit" x={x} y={y} width={w} height={h} rx={8} />
    </g>
  )
}

export default function Board2D() {
  const key = useDemo((s) => {
    const t = screenText(s)
    return [t.tone, ...t.lines].join('\n')
  })
  const [tone, ...lines] = key.split('\n')
  const led = tone === 'face' ? '#5fe08a' : tone === 'none' ? '#e8913a' : tone === 'off' ? '#2a2f33' : '#8fd0ff'
  const pins = Array.from({ length: 20 }, (_, i) => 50 + i * 47)
  return (
    <svg className="fd-board2d" viewBox="0 0 1040 660" role="group" aria-label="Illustrative ESP32-S3 board">
      <defs>
        <linearGradient id="fd-shield" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9dde1" />
          <stop offset="1" stopColor="#8f959b" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1000" height="660" rx="18" fill="#103629" />
      {[[40, 30], [960, 30], [40, 630], [960, 630]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="18" fill="none" stroke="#c9a04c" strokeWidth="9" />
      ))}
      <Hit id="pins" x={30} y={10} w={940} h={50} pad={[0, 0, 1040, 145]}>
        <rect x="30" y="22" width="945" height="26" fill="#16181b" />
        {pins.map((x) => <rect key={x} x={x - 5} y="30" width="10" height="10" fill="#c9a04c" />)}
      </Hit>
      <Hit id="pins" x={30} y={600} w={940} h={50} pad={[0, 515, 1040, 145]}>
        <rect x="30" y="612" width="945" height="26" fill="#16181b" />
        {pins.map((x) => <rect key={x} x={x - 5} y="620" width="10" height="10" fill="#c9a04c" />)}
      </Hit>
      <rect x="140" y="202" width="420" height="295" rx="6" fill="#1b2622" />
      <Hit id="antenna" x={140} y={205} w={110} h={290}>
        <path d="M150 240 v210 h15 v-210 h15 v210 h15 v-210 h15 v210 h15 v-210 h15 v210" fill="none" stroke="#c9a04c" strokeWidth="5" />
      </Hit>
      <Hit id="chip" x={255} y={220} w={300} h={260}>
        <rect x="255" y="220" width="300" height="260" rx="8" fill="url(#fd-shield)" />
      </Hit>
      <Hit id="camera" x={600} y={110} w={130} h={220}>
        <rect x="640" y="235" width="50" height="80" fill="#8a5a22" />
        <rect x="617" y="300" width="96" height="30" fill="#16181b" />
        <rect x="605" y="115" width="120" height="120" rx="6" fill="#16181b" />
        <circle cx="665" cy="175" r="46" fill="#d2d5d9" />
        <circle cx="665" cy="175" r="36" fill="#0c1220" />
        <circle cx="652" cy="162" r="9" fill="#5a6f88" />
      </Hit>
      <Hit id="screen" x={645} y={362} w={300} h={185}>
        <rect x="645" y="362" width="300" height="185" rx="6" fill="#16181b" />
        <rect x="665" y="373" width="260" height="154" fill={tone === 'off' ? '#050608' : '#06101c'} />
        {lines.map((l, i) => (
          <text
            key={i}
            x="795"
            y={450 + (i - (lines.length - 1) / 2) * 40}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={tone === 'face' ? '#9ff0b8' : tone === 'none' ? '#ffc58a' : '#d9ecff'}
            style={{ font: '600 36px "Saira Extra Condensed", "Arial Narrow", sans-serif' }}
          >
            {l}
          </text>
        ))}
      </Hit>
      <Hit id="led" x={895} y={70} w={60} h={50} pad={[852, 22, 146, 146]}>
        <rect x="907" y="83" width="36" height="24" fill="#16181b" />
        <rect x="915" y="87" width="20" height="16" fill={led} />
      </Hit>
      {[800, 865].map((x) => (
        <g key={x}>
          <rect x={x - 27} y="73" width="54" height="54" fill="#c8ccd0" />
          <circle cx={x} cy="100" r="16" fill="#16181b" />
        </g>
      ))}
      <Hit id="usb" x={925} y={205} w={110} h={120} pad={[894, 192, 146, 146]}>
        <rect x="935" y="215" width="95" height="100" rx="16" fill="#d2d5d9" />
        <rect x="1005" y="227" width="16" height="76" rx="6" fill="#16181b" />
      </Hit>
    </svg>
  )
}
