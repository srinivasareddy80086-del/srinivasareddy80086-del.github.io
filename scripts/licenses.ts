// Writes public/THIRD-PARTY-LICENSES.txt: the license text of every production dependency that
// can end up in the site's code. Run with: npm run licenses
import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dirs = execSync('npm ls --omit=dev --all --parseable', { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter((d) => d && d !== root && d.includes('node_modules'))
const seen = new Set<string>()
const parts: string[] = []
for (const d of [...new Set(dirs)].sort()) {
  const pkg = JSON.parse(readFileSync(join(d, 'package.json'), 'utf8'))
  const id = `${pkg.name}@${pkg.version}`
  if (seen.has(id)) continue
  seen.add(id)
  const file = readdirSync(d).find((f) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(f))
  const text = file && existsSync(join(d, file)) ? readFileSync(join(d, file), 'utf8').trim() : `License: ${pkg.license ?? 'see package'}`
  parts.push(`${'='.repeat(72)}\n${id} (${pkg.license ?? 'unknown'})\n${'='.repeat(72)}\n${text}\n`)
}
writeFileSync(
  join(root, 'public', 'THIRD-PARTY-LICENSES.txt'),
  `Open-source software used by this site, with each license as published by its authors.\n\n${parts.join('\n')}`,
)
console.log(`Wrote licenses for ${seen.size} packages.`)
