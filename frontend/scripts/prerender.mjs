// Build step: turn the SPA shell (dist/index.html) into static HTML for each marketing page.
//   dist/index.html            -> "/"        (prerendered home)
//   dist/features.html (+ features/index.html) -> "/features"
//   dist/faq.html (+ faq/index.html)           -> "/faq"
//   dist/app.html              -> the untouched SPA shell, for hosts that let you pick the fallback page
// Run after `vite build` and `vite build --ssr src/prerender.tsx --outDir dist-ssr` (see package.json).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const ssrDir = join(root, 'dist-ssr')
const { render, pages, DEFAULT_TITLE, SITE_URL } = await import(pathToFileURL(join(ssrDir, 'prerender.js')).href)

const shell = readFileSync(join(dist, 'index.html'), 'utf8')
writeFileSync(join(dist, 'app.html'), shell)

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Replace the value captured between groups 1 and 2. Function replacers, so "$" in content is literal. */
function setValue(html, re, value, what) {
  if (!re.test(html)) throw new Error(`prerender: ${what} not found in index.html`)
  return html.replace(re, (_, before, after) => `${before}${value}${after}`)
}

for (const page of pages) {
  const title = esc(page.title ? `${page.title} · Offerly` : DEFAULT_TITLE)
  const description = esc(page.description)
  const url = `${SITE_URL}${page.path}`
  let html = shell
  html = setValue(html, /(<title>)[^<]*(<\/title>)/, title, '<title>')
  html = setValue(html, /(<meta\s+name="description"\s+content=")[^"]*(")/, description, 'description')
  html = setValue(html, /(<link rel="canonical" href=")[^"]*(")/, url, 'canonical')
  html = setValue(html, /(<meta property="og:url" content=")[^"]*(")/, url, 'og:url')
  html = setValue(html, /(<meta property="og:title" content=")[^"]*(")/, title, 'og:title')
  html = setValue(html, /(<meta name="twitter:title" content=")[^"]*(")/, title, 'twitter:title')
  if (page.path !== '/') {
    // The home page keeps the shorter, hand-written social descriptions from index.html.
    html = setValue(html, /(<meta\s+property="og:description"\s+content=")[^"]*(")/, description, 'og:description')
    html = setValue(html, /(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, description, 'twitter:description')
  }

  // If a host serves this file for some other route (an SPA fallback), drop the prerendered markup
  // before it paints, so e.g. /board never flashes the home page. React then renders the right route.
  const guard =
    `<script>(function(){var p=location.pathname.replace(/\\/+$/,'')||'/';` +
    `if(p!==${JSON.stringify(page.path)})document.getElementById('root').replaceChildren()})()</script>`
  const body = render(page.path)
  if (!html.includes('<div id="root"></div>')) throw new Error('prerender: empty #root not found in index.html')
  html = html.replace('<div id="root"></div>', () => `<div id="root">${body}</div>${guard}`)

  // Hosts resolve "/features" differently: some to features.html, some to features/index.html.
  // Write both; the canonical link tells search engines which URL is the real one.
  const outs =
    page.path === '/'
      ? [join(dist, 'index.html')]
      : [join(dist, `${page.path.slice(1)}.html`), join(dist, page.path.slice(1), 'index.html')]
  for (const out of outs) {
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, html)
  }
  const shown = outs.map((o) => o.slice(root.length + 1)).join(', ')
  console.log(`prerendered ${page.path.padEnd(10)} -> ${shown}  (${(html.length / 1024).toFixed(1)} kB)`)
}

rmSync(ssrDir, { recursive: true, force: true })
