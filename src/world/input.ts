// Shared input state for the chase camera and the ship.
// Touch: one finger drags to look around, two fingers pinch to zoom, a tap selects.
// Mouse and trackpad: drag steers (in Ship.tsx), the wheel or a trackpad pinch zooms.
// Keyboard: + and - zoom.
import { useEffect } from 'react'
import type { ThreeEvent } from '@react-three/fiber'

export const ZOOM_MIN = 0.6
export const ZOOM_MAX = 2.6

/** Camera offsets added on top of the chase view. */
export const view = { yaw: 0, pitch: 0, zoom: 1, lastInput: -1e9 }
/** On-screen joystick, -1..1 on each axis (y is down on screen). */
export const stick = { x: 0, y: 0, active: false }

/** A click or tap that did not move far enough to be a drag or a look. */
export const isTap = (e: ThreeEvent<MouseEvent>) => e.delta < 10

const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))
export function zoomBy(factor: number) {
  view.zoom = clampZoom(view.zoom * factor)
}

const PITCH_LIMIT = 0.9

/** Installs look, pinch, wheel and keyboard zoom on the canvas. */
export function useLookAndZoom(el: HTMLElement, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const touches = new Map<number, { x: number; y: number }>()
    let pinchStart = 0
    let zoomStart = 1

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touches.size === 2) {
        const [a, b] = [...touches.values()]
        pinchStart = Math.hypot(a.x - b.x, a.y - b.y)
        zoomStart = view.zoom
      }
    }
    const move = (e: PointerEvent) => {
      const prev = touches.get(e.pointerId)
      if (!prev) return
      const now = { x: e.clientX, y: e.clientY }
      touches.set(e.pointerId, now)
      view.lastInput = performance.now()
      if (touches.size === 1) {
        // Drag to look: the view turns with the finger.
        view.yaw += (now.x - prev.x) * 0.006
        view.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, view.pitch + (now.y - prev.y) * 0.005))
      } else if (touches.size === 2 && pinchStart > 0) {
        const [a, b] = [...touches.values()]
        const dist = Math.hypot(a.x - b.x, a.y - b.y)
        // Fingers apart = closer.
        view.zoom = clampZoom(zoomStart * (pinchStart / Math.max(dist, 1)))
      }
    }
    const up = (e: PointerEvent) => {
      touches.delete(e.pointerId)
      if (touches.size < 2) pinchStart = 0
    }
    // Mouse wheel and trackpad scroll zoom; a trackpad pinch arrives as a wheel with ctrlKey.
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      zoomBy(Math.exp(dy * (e.ctrlKey ? 0.01 : 0.0012)))
    }
    // Safari's own pinch gesture would zoom the page instead of the scene.
    const gesture = (e: Event) => e.preventDefault()
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (t && t !== document.body && t.closest('input, textarea, select, [role="dialog"]')) return
      if (e.key === '+' || e.key === '=') zoomBy(1 / 1.15)
      else if (e.key === '-' || e.key === '_') zoomBy(1.15)
    }

    // A look or pinch may start on a label in the scene (they sit over the canvas); a tap there still selects it.
    const onLabel = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.('.world-labels')
    const labelDown = (e: PointerEvent) => onLabel(e) && down(e)
    const labelWheel = (e: WheelEvent) => onLabel(e) && wheel(e)
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointerdown', labelDown)
    window.addEventListener('wheel', labelWheel, { passive: false })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('gesturestart', gesture)
    el.addEventListener('gesturechange', gesture)
    window.addEventListener('keydown', key)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerdown', labelDown)
      window.removeEventListener('wheel', labelWheel)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('gesturestart', gesture)
      el.removeEventListener('gesturechange', gesture)
      window.removeEventListener('keydown', key)
    }
  }, [el, enabled])
}
