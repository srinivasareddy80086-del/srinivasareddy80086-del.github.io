// npx tsx scripts/resume-html.ts <out.html>
// Writes the résumé as plain, one-column HTML for printing to PDF (US Letter, 2 pages).
// Facts come only from src/content/portfolio.ts, which mirrors CONTENT_UPDATE.md. No phone number, no graphics.
import { writeFileSync } from 'node:fs'
import { portfolio as P } from '../src/content/portfolio.ts'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const linkedin = P.links.linkedin.replace(/^https?:\/\/(www\.)?/, '')
const projects = [P.projects.stockAssistant, P.projects.faceDetection]

const html = `<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<title>${esc(P.person.name)} Résumé</title>
<meta name="author" content="${esc(P.person.name)}">
<style>
  @page { size: Letter; margin: 0.5in 0.55in; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 10.5pt/1.24 Helvetica, Arial, sans-serif; color: #000; }
  h1 { font-size: 20pt; margin: 0; line-height: 1.1; }
  .headline { font-size: 11pt; margin: 2pt 0 0; }
  .contact { margin: 3pt 0 0; }
  .contact a { color: #000; text-decoration: none; }
  h2 { font-size: 11.5pt; text-transform: uppercase; letter-spacing: 0.04em; margin: 8pt 0 3pt; padding-bottom: 1pt; border-bottom: 0.75pt solid #000; }
  h3 { font-size: 10.5pt; margin: 5pt 0 0; }
  .meta { margin: 0; }
  p { margin: 2pt 0 0; }
  ul { margin: 2pt 0 0; padding-left: 13pt; }
  li { margin: 0.5pt 0 0; }
  .skills p { margin: 1pt 0 0; }
  h2, h3 { break-after: avoid; }
</style>
</head>
<body>
<h1>${esc(P.person.name)}</h1>
<p class="headline">${esc(P.person.headline)}</p>
<p class="contact">${esc(P.person.location)} | <a href="mailto:${esc(P.links.email)}">${esc(P.links.email)}</a> | <a href="${esc(P.links.linkedin)}">${esc(linkedin)}</a></p>

<h2>Summary</h2>
<p>${esc(P.person.about)}</p>

<h2>Experience</h2>
${P.experience
  .map(
    (e) => `<div class="job">
<h3>${esc(e.title)}, ${esc(e.company)}</h3>
<p class="meta">${esc(e.location)} | ${esc(e.period)}</p>
<p>${esc(e.summary)}</p>
<ul>
${e.details.map((d) => `<li>${esc(d.heading)}: ${esc(d.text)}</li>`).join('\n')}
</ul>
</div>`,
  )
  .join('\n')}

<h2>Projects</h2>
${projects
  .map(
    (p) => `<div class="project">
<h3>${esc(p.name)}</h3>
<p class="meta">${esc(p.tagline)}</p>
<p>${esc(p.summary)}</p>
<ul>
${p.points.map((d) => `<li>${esc(d.heading)}: ${esc(d.text)}</li>`).join('\n')}
<li>Stack: ${esc(p.stack.join(', '))}</li>
</ul>
</div>`,
  )
  .join('\n')}

<h2>Education</h2>
${P.education.map((e) => `<p><b>${esc(e.degree)}</b>, ${esc(e.school)}</p>`).join('\n')}

<h2>Certification</h2>
<p><b>${esc(P.certification.name)} (${esc(P.certification.code)})</b></p>
<p>${esc(P.certification.covers)}</p>

<h2>Skills</h2>
<div class="skills">
${P.skills.map((g) => `<p><b>${esc(g.group)}:</b> ${esc(g.items.join(', '))}</p>`).join('\n')}
</div>
</body>
</html>
`
const out = process.argv[2]
if (!out) throw new Error('usage: npx tsx scripts/resume-html.ts <out.html>')
writeFileSync(out, html)
console.log('wrote', out)
