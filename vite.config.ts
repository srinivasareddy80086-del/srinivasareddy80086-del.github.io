import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { sitePages } from './scripts/site-pages.ts'

// base './' keeps every asset path relative, so the build works at a domain root
// and under a GitHub Pages repository subpath alike. sitePages() fills each page's head
// from portfolio.ts and writes the static project pages, robots.txt and sitemap.xml.
// npm run preview:phone serves the build over https for testing the camera on a phone. The
// certificates come from scripts/phone-cert.sh and live outside the project.
const certDir = process.env.PHONE_HTTPS_DIR
const https =
  certDir && existsSync(join(certDir, 'server.crt'))
    ? { key: readFileSync(join(certDir, 'server.key')), cert: readFileSync(join(certDir, 'server.crt')) }
    : undefined

export default defineConfig({
  base: './',
  preview: https ? { https } : {},
  plugins: [react(), sitePages()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
})
