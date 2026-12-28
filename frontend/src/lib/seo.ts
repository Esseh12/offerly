import { useEffect } from 'react'

// Injected by vite.config.ts. Module scope must not touch `window`: marketing pages are prerendered in Node.
export const SITE_URL: string = import.meta.env.VITE_SITE_URL ?? ''
export const DEFAULT_TITLE = 'Offerly: Job Application Tracker with Kanban Board & Insights'
const DEFAULT_DESCRIPTION =
  'Track every job application from wishlist to offer. Kanban board, interview agenda, follow-up tasks ' +
  'and insights on your response rate. Paste a job link to autofill.'

type Seo = {
  /** Page title; " · Offerly" is appended. Omit for the default product title. */
  title?: string
  description?: string
  /** Path for the canonical URL, e.g. "/register". Only for public pages. */
  path?: string
  /** Private, signed-in pages must not be indexed. */
  index?: boolean
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

function setCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!href) return el?.remove()
  if (!el) {
    el = document.createElement('link')
    el.rel = 'canonical'
    document.head.appendChild(el)
  }
  el.href = href
}

/** Keeps the document head in step with the current route: title, description, robots and canonical. */
export function useSeo({ title, description = DEFAULT_DESCRIPTION, path, index = false }: Seo) {
  useEffect(() => {
    const fullTitle = title ? `${title} · Offerly` : DEFAULT_TITLE
    document.title = fullTitle
    setMeta('name', 'description', description)
    setMeta('name', 'robots', index ? 'index, follow' : 'noindex, nofollow')
    setMeta('property', 'og:title', fullTitle)
    setMeta('property', 'og:description', description)
    setMeta('name', 'twitter:title', fullTitle)
    setMeta('name', 'twitter:description', description)
    const url = index && path ? `${SITE_URL}${path}` : null
    setCanonical(url)
    if (url) setMeta('property', 'og:url', url)
  }, [title, description, path, index])
}
