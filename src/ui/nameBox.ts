// Where the opening prints the name, in CSS pixels. Shared by the still opening screen (main
// bundle, no three.js) and the eruption, whose particles settle into exactly this box.
import { portfolio } from '../content/portfolio.ts'

export const SAMPLE_PX = 160
export const NAME_FONT = `700 ${SAMPLE_PX}px "Saira Extra Condensed", "Arial Narrow", sans-serif`

/** Where the name sits on screen, so the printed name lines up with the particles. */
export interface NameBox {
  lines: string[]
  /** CSS pixels from the top of the window to the middle of the name */
  centerY: number
  fontPx: number
  lineHeightPx: number
}

/** Name lines and placement for a window size. The camera's portrait offset must match Ship.tsx. */
export function nameScreen(w: number, h: number) {
  const aspect = w / h
  const words = portfolio.person.name.split(' ')
  // "Srinivasa Reddy" / "Gurram" on narrow screens
  const lines = aspect < 1 ? [words.slice(0, -1).join(' '), words[words.length - 1]] : [portfolio.person.name]
  const portraitOffset = aspect < 0.8 ? 0.17 : 0
  const short = h < 520 && aspect >= 1
  const up = aspect < 0.8 ? 0.13 : short ? 0.28 : aspect < 1.3 ? 0.15 : 0.19
  // The name spans 84% of the width, or less on wide screens (1.9 or 1.35 times the height).
  const widthPx = Math.min(w * 0.84, h * (short ? 1.35 : 1.9))
  return { lines, up, short, centerY: h * (0.5 - up - portraitOffset), widthPx }
}

/** Width of the canvas the eruption samples the name from (widest line plus a 10px margin each side). */
export function sampleWidth(lines: string[]) {
  const g = document.createElement('canvas').getContext('2d')
  if (!g) return null
  g.font = NAME_FONT
  return Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 20
}

export function nameBox(w: number, h: number, canvasW: number): NameBox {
  const L = nameScreen(w, h)
  const scale = L.widthPx / canvasW
  return { lines: L.lines, centerY: L.centerY, fontPx: SAMPLE_PX * scale, lineHeightPx: SAMPLE_PX * 1.02 * scale }
}

/** The name box once the heading font has loaded, or null if it cannot be measured. */
export async function measureNameBox(w: number, h: number) {
  try {
    await document.fonts.load(NAME_FONT)
  } catch {
    /* measure with whatever font is available */
  }
  const cw = sampleWidth(nameScreen(w, h).lines)
  return cw ? nameBox(w, h, cw) : null
}
