// npm run content:check
// Prints filled and empty content slots. Fails if a local media path is missing,
// or if anything from an employer (code, links, media, internal names) is added to Experience.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { portfolio } from '../src/content/portfolio.ts'
import { listSlots } from '../src/content/slots.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const slots = listSlots(portfolio)
const filled = slots.filter((s) => s.filled)
const empty = slots.filter((s) => !s.filled)

console.log(`\nFilled (${filled.length})`)
for (const s of filled) console.log(`  ✓ ${s.path}`)
console.log(`\nEmpty (${empty.length})`)
for (const s of empty) console.log(`  · ${s.path}${s.hiddenWhenEmpty ? '  (nothing shown until supplied)' : '  (shows the architecture diagram until supplied)'}`)

// Experience is employer work: text only. No code links, media, screenshots or extra fields.
const allowedExperienceKeys = new Set(['id', 'title', 'company', 'short', 'location', 'period', 'summary', 'highlights', 'details', 'metrics'])
const employerProblems: string[] = []
for (const e of portfolio.experience) {
  for (const k of Object.keys(e)) if (!allowedExperienceKeys.has(k)) employerProblems.push(`experience.${e.id}.${k} is not allowed (only ${[...allowedExperienceKeys].join(', ')})`)
  const text = JSON.stringify(e)
  if (/https?:\/\/|www\.|github|gitlab|bitbucket|\.(png|jpe?g|webp|gif|mp4|webm|pdf)\b/i.test(text)) employerProblems.push(`experience.${e.id} contains a link or media file`)
}
const mediaDir = join(root, 'public', 'media')
if (existsSync(mediaDir))
  for (const d of readdirSync(mediaDir))
    if (portfolio.experience.some((e) => d.toLowerCase().includes(e.id)))
      employerProblems.push(`public/media/${d} looks like employer media; experience must not ship media`)
if (employerProblems.length) {
  console.error(`\nEmployer content rules broken (${employerProblems.length}):`)
  for (const p of employerProblems) console.error(`  ✗ ${p}`)
  process.exit(1)
}
console.log('\nExperience is text only: no code links, media or extra fields.')

const broken: string[] = []
for (const s of slots)
  for (const f of s.localFiles) {
    const full = join(root, 'public', f)
    if (!existsSync(full) || !statSync(full).isFile()) broken.push(`${s.path} -> public/${f}`)
  }

if (broken.length) {
  console.error(`\nBroken local media paths (${broken.length}):`)
  for (const b of broken) console.error(`  ✗ ${b}`)
  process.exit(1)
}
console.log('\nAll local media paths resolve.')

// Face detection demo: the model, runtime, license and every sample image ship with the site.
const fd = portfolio.faceDemo
const demoProblems: string[] = []
const need = (rel: string, dir = false) => {
  const full = join(root, 'public', rel)
  if (!existsSync(full) || (dir ? !statSync(full).isDirectory() || !readdirSync(full).length : !statSync(full).isFile())) demoProblems.push(`public/${rel}`)
}
need(fd.model.file)
need(fd.model.licenseFile)
need(fd.model.runtime, true)
for (const s of fd.samples) {
  need(s.src)
  need(s.thumb)
  if (!s.credit.author || !s.credit.license || !s.credit.source) demoProblems.push(`sample ${s.id} has no full credit`)
}
// The size the demo states before power-on must match what powering on downloads:
// the SIMD runtime and its loader, the model and the MediaPipe code chunk.
{
  const rt = join(root, 'public', fd.model.runtime)
  let bytes = statSync(join(root, 'public', fd.model.file)).size
  for (const f of ['vision_wasm_internal.wasm', 'vision_wasm_internal.js']) bytes += existsSync(join(rt, f)) ? statSync(join(rt, f)).size : 0
  const bundle = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'vision_bundle.mjs')
  if (existsSync(bundle)) bytes += statSync(bundle).size
  const mb = bytes / 1e6
  if (Math.abs(mb - fd.download.mb) > 0.6) demoProblems.push(`faceDemo.download.mb is ${fd.download.mb}, but powering on downloads about ${mb.toFixed(1)} MB`)
}
if (fd.disclaimer !=='Browser demo inspired by my ESP32-S3 project. The board is illustrative, and this is not my device’s model.')
  demoProblems.push('faceDemo.disclaimer is not the required text')
if (demoProblems.length) {
  console.error(`\nFace detection demo files missing (${demoProblems.length}):`)
  for (const p of demoProblems) console.error(`  ✗ ${p}`)
  process.exit(1)
}
console.log(`Face detection demo: model, runtime, license and ${fd.samples.length} sample images found.`)

// Skills and connections must match CONTENT_UPDATE.md exactly (the only source of facts).
// That file is private and stays out of the public repository, so this comparison runs only
// where it exists (on the owner's computer); everything above also runs in GitHub Actions.
const updatePath = join(root, 'CONTENT_UPDATE.md')
if (!existsSync(updatePath)) {
  console.log('CONTENT_UPDATE.md is not here (public repository): skipped the skills and connections comparison.\n')
} else {
  const update = readFileSync(updatePath, 'utf8')
  const fileList = (label: string) => {
    const m = update.match(new RegExp(`^- \\*\\*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\*\\* (.+)$`, 'm'))
    return m ? m[1].split(', ').map((x) => x.trim()) : null
  }
  const factProblems: string[] = []
  for (const g of portfolio.skills) {
    const want = fileList(g.group)
    if (!want) factProblems.push(`skill group "${g.group}" is not in CONTENT_UPDATE.md`)
    else if (want.join('|') !== g.items.join('|')) factProblems.push(`skill group "${g.group}" differs from CONTENT_UPDATE.md`)
  }
  const fileSkills = update.slice(update.indexOf('## Skills'), update.indexOf('**Connections')).match(/^- \*\*.+$/gm) ?? []
  if (fileSkills.length !== portfolio.skills.length) factProblems.push(`CONTENT_UPDATE.md has ${fileSkills.length} skill groups, the site has ${portfolio.skills.length}`)
  const connLabel: Record<string, string> = {
    'liberty-mutual': 'Liberty Mutual',
    kireeti: 'Kireeti Soft Technologies',
    bajaj: 'Bajaj Finserv',
    stockAssistant: 'Stock Market AI Assistant',
    faceDetection: 'Face detection',
    aws: 'AWS certification',
  }
  for (const [id, items] of Object.entries(portfolio.connections)) {
    const want = fileList(connLabel[id])
    if (!want || want.join('|') !== items.join('|')) factProblems.push(`connections.${id} differs from CONTENT_UPDATE.md`)
  }
  const count = portfolio.skills.reduce((n, g) => n + g.items.length, 0)
  if (factProblems.length) {
    console.error(`\nFacts differ from CONTENT_UPDATE.md (${factProblems.length}):`)
    for (const p of factProblems) console.error(`  ✗ ${p}`)
    process.exit(1)
  }
  console.log(`Skills (${count}) and connections match CONTENT_UPDATE.md.\n`)
}
