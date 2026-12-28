import { Check, Link2, WandSparkles } from 'lucide-react'
import type { ReactNode } from 'react'

/** A quiet browser window around a product screenshot. */
export function BrowserFrame({ children, url = 'offerly.app/board' }: { children: ReactNode; url?: string }) {
  return (
    <div className="mk-frame">
      <div className="mk-frame-bar" aria-hidden>
        <span className="mk-frame-dots">
          <i />
          <i />
          <i />
        </span>
        <span className="mk-frame-url">{url}</span>
      </div>
      {children}
    </div>
  )
}

type ShotProps = {
  name: string
  alt: string
  width: number
  height: number
  /** Ship a dark-mode capture too (public/product/<name>-dark.webp). */
  dark?: boolean
  priority?: boolean
}

/** Product screenshot that follows the page theme when a dark capture exists. */
export function Shot({ name, alt, width, height, dark, priority }: ShotProps) {
  const common = { width, height, decoding: 'async' as const }
  // Only the default (light) capture is preloaded at high priority. The other variant is lazy: browsers
  // skip lazy images that are display:none, so each visitor downloads just the one their theme shows.
  const eager = priority ? { loading: 'eager' as const, fetchPriority: 'high' as const } : { loading: 'lazy' as const }
  return (
    <>
      <img {...common} {...eager} className={dark ? 'mk-shot mk-shot-light' : 'mk-shot'} src={`/product/${name}.webp`} alt={alt} />
      {dark && (
        <img {...common} loading="lazy" className="mk-shot mk-shot-dark" src={`/product/${name}-dark.webp`} alt={alt} />
      )}
    </>
  )
}

const FILLED: [string, string][] = [
  ['Company', 'Northwind Labs'],
  ['Role', 'Senior Backend Engineer'],
  ['Location', 'Berlin, Germany'],
  ['Work mode', 'Hybrid'],
]

/** Illustration of autofill: a pasted link, then the fields filling themselves in. */
export function AutofillMock() {
  return (
    <div className="mk-autofill" aria-hidden>
      <div className="mk-autofill-bar">
        <Link2 />
        <span className="mk-autofill-url">boards.greenhouse.io/northwind/jobs/4021</span>
        <span className="mk-autofill-btn">
          <WandSparkles /> Autofill
        </span>
      </div>
      <div className="mk-autofill-fields">
        {FILLED.map(([label, value], i) => (
          <div key={label} className="mk-autofill-field" style={{ animationDelay: `${300 + i * 140}ms` }}>
            <span className="mk-autofill-label">{label}</span>
            <span className="mk-autofill-value">
              {value}
              <Check />
            </span>
          </div>
        ))}
      </div>
      <div className="mk-autofill-note">
        <Check /> Filled 4 fields from the job posting
      </div>
    </div>
  )
}
