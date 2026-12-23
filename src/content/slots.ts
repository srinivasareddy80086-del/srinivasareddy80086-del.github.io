// Lists every content slot the owner fills in later, so both the dev panel
// and `npm run content:check` report the same thing.
import type { Portfolio } from './portfolio.ts'

export interface SlotStatus {
  path: string
  filled: boolean
  /** Only video slots show something while empty (the architecture diagram); every other empty slot shows nothing. */
  hiddenWhenEmpty: boolean
  /** Local media paths (relative to /public) referenced by this slot */
  localFiles: string[]
}

const isLocal = (s: string) => !/^(https?:|mailto:|data:)/.test(s)

function collectLocal(value: unknown, keys: string[] = []): string[] {
  if (value == null) return []
  if (typeof value === 'string') {
    const key = keys[keys.length - 1]
    const pathKeys = ['src', 'poster', 'captions']
    return isLocal(value) && (pathKeys.includes(key) || keys[0] === 'audio' || /\.(mp4|webm|m4a|ogg|mp3|pdf|png|jpe?g|webp|vtt)$/i.test(value))
      ? [value]
      : []
  }
  if (Array.isArray(value)) return value.flatMap((v) => collectLocal(v, keys))
  if (typeof value === 'object')
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => collectLocal(v, [...keys, k]))
  return []
}

export function listSlots(p: Portfolio): SlotStatus[] {
  const slots: [string, unknown, string[]][] = [
    ['links.github', p.links.github, []],
    ['links.resumePdf', p.links.resumePdf, ['resumePdf']],
    ['links.awsCredential', p.links.awsCredential, []],
    ['site.url', p.site.url, []],
    ['site.socialImage', p.site.socialImage, ['socialImage']],
    ['projects.stockAssistant.preview', p.projects.stockAssistant.preview, ['preview']],
    ['projects.faceDetection.preview', p.projects.faceDetection.preview, ['preview']],
  ]
  for (const [k, v] of Object.entries(p.projects.stockAssistant))
    if (['repo', 'demo', 'video', 'evaluation', 'recordedRun'].includes(k)) slots.push([`projects.stockAssistant.${k}`, v, [k]])
  for (const [k, v] of Object.entries(p.projects.faceDetection))
    if (['repo', 'demo', 'video'].includes(k)) slots.push([`projects.faceDetection.${k}`, v, [k]])
  for (const e of p.experience) slots.push([`experience.${e.id}.metrics`, e.metrics, ['metrics']])
  for (const [k, v] of Object.entries(p.audio)) slots.push([`audio.${k}`, v, ['audio', k]])

  return slots.map(([path, value, keys]) => ({
    path,
    hiddenWhenEmpty: !path.endsWith('.video'),
    filled: value != null && !(Array.isArray(value) && value.length === 0),
    localFiles: path.startsWith('audio.') && typeof value === 'string' && isLocal(value) ? [value] : collectLocal(value, keys),
  }))
}
