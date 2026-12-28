import { Link } from 'react-router'
import { useSeo } from '../lib/seo'
import { FAQS, PAGES } from './content'
import { FinalCta } from './HomePage'
import { DEMO_HREF } from './MarketingLayout'

// FAQPage structured data, so search engines can show these answers directly.
const FAQ_JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
}).replace(/</g, '\\u003c') // never let content close the <script> early

export default function FaqPage() {
  useSeo({ ...PAGES.faq, index: true })

  return (
    <>
      <section className="mk-hero mk-hero-compact">
        <div className="mk-container mk-hero-inner">
          <p className="mk-pill">
            <span className="mk-pill-dot" /> FAQ
          </p>
          <h1 className="mk-display">Questions, answered.</h1>
          <p className="mk-lead">
            Can’t find what you’re looking for? The quickest way to see Offerly is the{' '}
            <Link className="link" to={DEMO_HREF}>
              live demo
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="mk-section mk-section-tight">
        <div className="mk-container mk-narrow">
          <div className="mk-faq mk-faq-full">
            {FAQS.map((f, i) => (
              <details key={f.q} open={i === 0}>
                <summary>
                  <h2>{f.q}</h2>
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <FinalCta />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: FAQ_JSON_LD }} />
    </>
  )
}
