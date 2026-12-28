// Server entry for the build-time prerender (scripts/prerender.mjs). Renders the public marketing pages
// to static HTML so crawlers and link previews get full content without running JavaScript.
// Build-only module, never hot-reloaded, so the fast-refresh export rule doesn't apply.
/* oxlint-disable react/only-export-components */
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { Routes, StaticRouter } from 'react-router'
import { DEFAULT_TITLE, SITE_URL } from './lib/seo'
import { PAGES } from './marketing/content'
import { marketingRoutes } from './marketing/routes'

export { DEFAULT_TITLE, SITE_URL }
export const pages = Object.values(PAGES)

export function render(path: string): string {
  return renderToString(
    <StrictMode>
      <StaticRouter location={path}>
        <Routes>{marketingRoutes()}</Routes>
      </StaticRouter>
    </StrictMode>,
  )
}
