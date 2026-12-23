// Build-time page heads: title, description, link previews and structured data, all from
// portfolio.ts. Also writes the static project pages (/projects/<slug>/index.html),
// robots.txt and, once the site's web address is known, sitemap.xml.
import type { Plugin } from 'vite'
import { portfolio as P } from '../src/content/portfolio.ts'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const projects = Object.values(P.projects)

/** The final web address, ending in "/", or null while it does not exist. */
export function siteUrl(): string | null {
  const u = process.env.VITE_SITE_URL || P.site.url
  if (!u) return null
  return u.endsWith('/') ? u : u + '/'
}

interface Page { path: string; title: string; description: string; image: string | null; imageAlt: string; type: 'website' | 'article'; data: object; noscript: string }

function person(url: string | null) {
  return {
    '@type': 'Person',
    '@id': url ? `${url}#person` : '#person',
    name: P.person.name,
    description: P.person.headline,
    ...(url && { url }),
    email: `mailto:${P.links.email}`,
    address: { '@type': 'PostalAddress', addressLocality: P.person.location.split(', ')[0], addressRegion: P.person.location.split(', ')[1] },
    alumniOf: P.education.map((e) => ({ '@type': 'CollegeOrUniversity', name: e.school })),
    hasCredential: { '@type': 'EducationalOccupationalCredential', name: `${P.certification.name} (${P.certification.code})`, description: P.certification.covers },
    knowsAbout: P.skills.flatMap((g) => g.items),
    sameAs: [P.links.linkedin, P.links.github].filter(Boolean),
  }
}

function pages(url: string | null): Page[] {
  const abs = (p: string | null) => (p && url ? url + p : null)
  const home: Page = {
    path: '',
    title: P.site.pageTitle,
    description: P.site.description,
    image: abs(P.site.socialImage),
    imageAlt: `${P.person.name}: ${P.person.headline}`,
    type: 'website',
    data: { '@context': 'https://schema.org', '@graph': [person(url), { '@type': 'WebSite', name: P.person.name, description: P.site.description, ...(url && { url }), author: { '@id': url ? `${url}#person` : '#person' } }] },
    noscript: `<h1>${esc(P.person.name)}</h1><p>${esc(P.person.headline)}</p><p>${esc(P.person.about)}</p><ul>${projects.map((p) => `<li><a href="projects/${p.slug}/">${esc(p.name)}</a>: ${esc(p.summary)}</li>`).join('')}</ul>`,
  }
  const own = projects.map((p): Page => ({
    path: `projects/${p.slug}/`,
    title: `${p.name} · ${P.person.name}`,
    description: `${p.name}, ${p.tagline.charAt(0).toLowerCase() + p.tagline.slice(1)}. ${p.summary} A project by ${P.person.name}.`,
    image: abs(p.preview),
    imageAlt: `${p.name}: ${p.summary}`,
    type: 'article',
    data: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CreativeWork', name: p.name, alternativeHeadline: p.tagline, description: p.summary, keywords: p.stack.join(', '), ...(url && { url: url + `projects/${p.slug}/` }), ...(abs(p.preview) && { image: abs(p.preview) }), author: { '@id': url ? `${url}#person` : '#person' } },
        person(url),
      ],
    },
    noscript: `<h1>${esc(p.name)}</h1><p>${esc(p.tagline)}</p><p>${esc(p.summary)}</p><ul>${p.points.map((d) => `<li>${esc(d.heading)}: ${esc(d.text)}</li>`).join('')}</ul><p>Built with ${esc(p.stack.join(', '))}.</p><p><a href="../../">${esc(P.person.name)}</a></p>`,
  }))
  const fd = P.projects.faceDetection, demo = P.faceDemo
  const demoPage: Page = {
    path: 'demos/face-detection/',
    title: `${demo.title} · ${P.person.name}`,
    description: `Try face detection in your browser on an illustrative ESP32-S3 board. ${demo.disclaimer}`,
    image: abs(fd.preview),
    imageAlt: `${fd.name}: ${fd.summary}`,
    type: 'website',
    data: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebApplication', name: demo.title, description: demo.disclaimer, applicationCategory: 'DemoApplication', browserRequirements: 'Requires JavaScript', ...(url && { url: url + 'demos/face-detection/' }), author: { '@id': url ? `${url}#person` : '#person' } },
        person(url),
      ],
    },
    noscript: `<h1>${esc(demo.title)}</h1><p>${esc(demo.disclaimer)}</p><p>The demo runs ${esc(demo.model.name)} in your browser and needs JavaScript.</p><ul>${demo.projectFacts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul><p><a href="../../projects/${fd.slug}/">${esc(fd.name)}</a> · <a href="../../">${esc(P.person.name)}</a></p>`,
  }
  return [home, ...own, demoPage]
}

function head(pg: Page, url: string | null) {
  const t = [
    `<title>${esc(pg.title)}</title>`,
    `<meta name="description" content="${esc(pg.description)}" />`,
    `<meta name="author" content="${esc(P.person.name)}" />`,
    url && `<link rel="canonical" href="${esc(url + pg.path)}" />`,
    `<meta property="og:type" content="${pg.type}" />`,
    `<meta property="og:site_name" content="${esc(P.person.name)}" />`,
    `<meta property="og:title" content="${esc(pg.title)}" />`,
    `<meta property="og:description" content="${esc(pg.description)}" />`,
    url && `<meta property="og:url" content="${esc(url + pg.path)}" />`,
    pg.image && `<meta property="og:image" content="${esc(pg.image)}" />\n    <meta property="og:image:width" content="1200" />\n    <meta property="og:image:height" content="630" />\n    <meta property="og:image:alt" content="${esc(pg.imageAlt)}" />`,
    `<meta name="twitter:card" content="${pg.image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${esc(pg.title)}" />`,
    `<meta name="twitter:description" content="${esc(pg.description)}" />`,
    pg.image && `<meta name="twitter:image" content="${esc(pg.image)}" />`,
    `<script type="application/ld+json">${JSON.stringify(pg.data).replace(/</g, '\\u003c')}</script>`,
  ]
  return t.filter(Boolean).join('\n    ')
}

// Old addresses (?project=<slug>) move to the project's own page before anything loads.
const redirect = `<script>(function(){var q=new URLSearchParams(location.search),s=q.get('project');if(s&&${JSON.stringify(projects.map((p) => p.slug))}.indexOf(s)>=0&&!/projects\\//.test(location.pathname)){q.delete('project');var r=q.toString();location.replace(location.pathname.replace(/index\\.html$/,'')+'projects/'+s+'/'+(r?'?'+r:'')+location.hash)}})()</script>`

const fill = (html: string, pg: Page, url: string | null, extra = '') =>
  html
    .replace(/<!--head-->[\s\S]*?<!--\/head-->/, `<!--head-->\n    ${head(pg, url)}${extra}\n    <!--/head-->`)
    .replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><div style="font-family:sans-serif;padding:2rem;max-width:46rem;line-height:1.5;color:#eaf0fa;background:#070a12">${pg.noscript}</div></noscript>`)

export function sitePages(): Plugin {
  return {
    name: 'site-pages',
    transformIndexHtml(html) {
      const url = siteUrl()
      return fill(html, pages(url)[0], url, '\n    ' + redirect)
    },
    generateBundle: { order: 'post', handler(_, bundle) {
      const url = siteUrl()
      const index = bundle['index.html']
      if (!index || index.type !== 'asset') return
      // Preload the fonts used above the fold, so text does not reflow when they arrive.
      const fonts = Object.keys(bundle).filter((f) => /assets\/saira-(extra-condensed-)?latin-\d00-normal-[\w-]+\.woff2$/.test(f)).sort()
      const preload = fonts.map((f) => `<link rel="preload" href="./${f}" as="font" type="font/woff2" crossorigin />`).join('\n    ')
      const html = String(index.source).replace('<!--/head-->', `<!--/head-->\n    ${preload}`)
      index.source = html
      for (const pg of pages(url).slice(1)) {
        const deeper = fill(html, pg, url)
          .replace(/\n\s*<script>\(function\(\)\{var q=new URLSearchParams[\s\S]*?<\/script>/, '')
          .replace(/(href|src)="\.\/(?!\/)/g, '$1="../../')
        this.emitFile({ type: 'asset', fileName: `${pg.path}index.html`, source: deeper })
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n${url ? `\nSitemap: ${url}sitemap.xml\n` : ''}` })
      if (url)
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages(url).map((p) => `  <url><loc>${esc(url + p.path)}</loc></url>`).join('\n')}\n</urlset>\n`,
        })
    } },
  }
}
