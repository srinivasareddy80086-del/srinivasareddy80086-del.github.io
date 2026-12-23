// Where the site lives, and the paths of the project pages (/projects/<slug>/) and the
// face detection demo (/demos/face-detection/). Works at a domain root and under a subpath.
const PROJECT_PATH = /projects\/([a-z0-9-]+)\/?(index\.html)?$/
const DEMO_PATH = /demos\/face-detection\/?(index\.html)?$/

/** The site's root path, always ending in "/" (e.g. "/" or "/my-portfolio/"). */
export const ROOT = (() => {
  const p = location.pathname.replace(PROJECT_PATH, '').replace(DEMO_PATH, '').replace(/index\.html$/, '')
  return p.endsWith('/') ? p : p + '/'
})()

/** The project slug in the current path, if this is a project page. */
export const projectFromPath = () => location.pathname.match(PROJECT_PATH)?.[1] ?? null

/** A project page's path, e.g. "/my-portfolio/projects/stock-market-ai-assistant/". */
export const projectPath = (slug: string) => `${ROOT}projects/${slug}/`

/** True on the face detection demo's own page. */
export const demoFromPath = () => DEMO_PATH.test(location.pathname)

/** The face detection demo's own page. */
export const DEMO_HREF = () => `${ROOT}demos/face-detection/`
/** Path of the demo page under the site root, for the build. */
export const DEMO_SUBPATH = 'demos/face-detection/'
