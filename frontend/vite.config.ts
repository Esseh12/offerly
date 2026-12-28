import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { MARKETING_PATHS } from './src/marketing/content.ts'

// Pages crawlers may index (listed in the sitemap). Everything else is behind login and marked noindex.
const PUBLIC_PATHS = [...MARKETING_PATHS, '/register', '/login']

/**
 * SEO plumbing that needs the site's absolute URL (canonical, Open Graph, sitemap).
 * Set VITE_SITE_URL (e.g. https://offerly.app) in the environment or frontend/.env at build time.
 */
function seo(siteUrl: string): Plugin {
  // Allow everything: crawlers need /assets to render the SPA, and must be able to fetch the signed-in
  // routes to see their `noindex` (a robots.txt block would hide it). Private pages stay out via noindex.
  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`
  const sitemap =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    PUBLIC_PATHS.map((p) => `  <url><loc>${siteUrl}${p}</loc></url>\n`).join('') +
    `</urlset>\n`
  const files: Record<string, [string, string]> = {
    '/robots.txt': ['text/plain', robots],
    '/sitemap.xml': ['application/xml', sitemap],
  }

  let ssr = false
  return {
    name: 'offerly-seo',
    configResolved(config) {
      ssr = Boolean(config.build.ssr)
    },
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = req.url && files[req.url]
        if (!file) return next()
        res.setHeader('Content-Type', `${file[0]}; charset=utf-8`)
        res.end(file[1])
      })
    },
    generateBundle() {
      if (ssr) return // the prerender bundle (dist-ssr) is a build tool, not part of the site
      for (const [path, [, source]] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName: path.slice(1), source })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const siteUrl = (env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/+$/, '')

  return {
    plugins: [react(), seo(siteUrl)],
    define: { 'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl) },
    server: {
      // Forward /api/* to FastAPI so the browser sees one origin: no CORS, and the
      // refresh-token cookie stays first-party. Override with API_PROXY_TARGET.
      proxy: {
        '/api': {
          target: process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:8000',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
      },
    },
    build: {
      // React, React Query, dnd-kit and cmdk together are ~160 kB gzipped; pages are split out.
      chunkSizeWarningLimit: 600,
    },
  }
})
