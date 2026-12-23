// The eruption's progress, kept in the main bundle so the opening screen (drawn before the 3D
// world loads) and the eruption (inside it) share one state and one name element.
import { create } from 'zustand'
import type { NameBox } from './nameBox.ts'

// About 3 seconds: collapse (0.5 s), eruption, and the debris settles into the name by 3 s.
export const SETTLED_AT = 3.0

export const useEruption = create<{ t: number; settled: boolean; name: NameBox | null; skip: () => void }>((set) => ({
  t: 0,
  settled: false,
  name: null,
  skip: () => set({ t: SETTLED_AT, settled: true }),
}))
