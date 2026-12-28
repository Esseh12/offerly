import {
  ArrowRight,
  CalendarClock,
  ChartColumn,
  Check,
  Command,
  FileSpreadsheet,
  History,
  SquareKanban,
  Keyboard,
  MoonStar,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router'
import { useSeo } from '../lib/seo'
import { AUTOFILL_SOURCES, FAQS, PAGES } from './content'
import { CtaButtons } from './MarketingLayout'
import { AutofillMock, BrowserFrame, Shot } from './visuals'

const PROBLEMS = [
  {
    icon: SquareKanban,
    q: '“Wait, did I already apply there?”',
    a: 'Every role sits on one board, from wishlist to offer, so you always know where things stand.',
  },
  {
    icon: CalendarClock,
    q: '“When was that second interview?”',
    a: 'Interviews and follow-ups land in one agenda. Overdue ones are flagged before they slip.',
  },
  {
    icon: ChartColumn,
    q: '“Is any of this actually working?”',
    a: 'Insights show your response rate, where interviews come from and how long replies take.',
  },
]

const SMALL_FEATURES = [
  { icon: Command, title: 'Command palette', text: 'Press ⌘K to search applications or jump anywhere.' },
  { icon: Keyboard, title: 'Keyboard first', text: 'N adds an application. ⌘↵ saves. Your hands stay on the keys.' },
  { icon: History, title: 'Full history', text: 'Every status change is kept, so the timeline tells the real story.' },
  { icon: FileSpreadsheet, title: 'CSV export', text: 'Take everything with you. Opens cleanly in Excel or Sheets.' },
  { icon: MoonStar, title: 'Dark mode', text: 'Follows your system, or choose the theme you like.' },
  { icon: ShieldCheck, title: 'Secure sessions', text: 'Argon2 passwords, httpOnly cookies and rotating tokens.' },
]

const STEPS = [
  { title: 'Add the roles you want', text: 'Paste a job link to autofill it, or type the details in seconds.' },
  { title: 'Move them as you hear back', text: 'Drag cards along. Scheduling an interview moves the card for you.' },
  { title: 'Learn and adjust', text: 'See which sources get replies and put your effort where it pays off.' },
]

export default function HomePage() {
  useSeo({ ...PAGES.home, index: true })

  return (
    <>
      <section className="mk-hero">
        <div className="mk-container mk-hero-inner">
          <p className="mk-pill">
            <span className="mk-pill-dot" /> Free job application tracker
          </p>
          <h1 className="mk-display">Every application, from wishlist to offer.</h1>
          <p className="mk-lead">
            Offerly replaces the job-search spreadsheet with a board you’ll actually keep up to date, an agenda that
            remembers your interviews and follow-ups, and insights that show what’s getting replies.
          </p>
          <CtaButtons />
          <p className="mk-fineprint">No credit card. Export your data anytime.</p>
        </div>
        <div className="mk-container mk-hero-shot">
          <BrowserFrame>
            <Shot name="board" dark priority width={1440} height={900} alt="Offerly's board: applications in Wishlist, Applied, Interviewing and Offer columns" />
          </BrowserFrame>
        </div>
      </section>

      <section className="mk-strip" aria-label="Autofill support">
        <div className="mk-container mk-strip-inner">
          <span>Autofill works with job links from</span>
          <ul>
            {AUTOFILL_SOURCES.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mk-section">
        <div className="mk-container">
          <header className="mk-section-head">
            <p className="mk-eyebrow">Why Offerly</p>
            <h2 className="mk-h2">A job search has a lot of moving parts.</h2>
            <p className="mk-sub">Spreadsheets and sticky notes stop keeping up somewhere around application twenty.</p>
          </header>
          <div className="mk-problems">
            {PROBLEMS.map(({ icon: Icon, q, a }) => (
              <article key={q} className="mk-card">
                <span className="mk-icon">
                  <Icon />
                </span>
                <h3>{q}</h3>
                <p>{a}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mk-section mk-tour">
        <div className="mk-container mk-rows">
          <div className="mk-row">
            <div className="mk-row-copy">
              <p className="mk-eyebrow">Autofill</p>
              <h2 className="mk-h2">Paste a link. Skip the typing.</h2>
              <p className="mk-sub">
                Drop in a job posting and Offerly pulls out the company, role and location for you. It reads the
                structured data careers sites publish, so it works far beyond the big job boards.
              </p>
              <ul className="mk-checks">
                <li><Check /> Greenhouse, Lever, Ashby, Workday and LinkedIn</li>
                <li><Check /> Any page with standard job-posting data</li>
                <li><Check /> Keeps the link, so the posting is one click away</li>
              </ul>
            </div>
            <div className="mk-row-visual mk-visual-soft">
              <AutofillMock />
            </div>
          </div>

          <div className="mk-row mk-row-flip">
            <div className="mk-row-copy">
              <p className="mk-eyebrow">One place per role</p>
              <h2 className="mk-h2">Everything about a role, in one place.</h2>
              <p className="mk-sub">
                Open any card for its details, salary range, interviews, tasks, contacts and a timeline of everything
                that’s happened, without losing your place on the board.
              </p>
              <ul className="mk-checks">
                <li><Check /> Interviews with time, length, location and interviewers</li>
                <li><Check /> Recruiters and hiring managers saved as contacts</li>
                <li><Check /> An activity timeline built from real status history</li>
              </ul>
            </div>
            <div className="mk-row-visual mk-visual-soft">
              <div className="mk-panel">
                <Shot name="application" dark width={620} height={560} alt="An application's detail panel with tabs for interviews, tasks, contacts and activity" />
              </div>
            </div>
          </div>

          <div className="mk-row">
            <div className="mk-row-copy">
              <p className="mk-eyebrow">Agenda</p>
              <h2 className="mk-h2">Never miss an interview or a follow-up.</h2>
              <p className="mk-sub">
                Upcoming interviews, grouped by day, next to every task you’ve set yourself. Overdue follow-ups rise
                to the top, so the ones that matter don’t go cold.
              </p>
              <ul className="mk-checks">
                <li><Check /> Today, this week and later, at a glance</li>
                <li><Check /> Tick tasks off right from the list</li>
              </ul>
            </div>
            <div className="mk-row-visual mk-visual-soft">
              <div className="mk-panel">
                <Shot name="agenda-panel" dark width={601} height={626} alt="Upcoming interviews grouped by day, each with time, company, round and location" />
              </div>
            </div>
          </div>

          <div className="mk-row mk-row-flip">
            <div className="mk-row-copy">
              <p className="mk-eyebrow">Insights</p>
              <h2 className="mk-h2">Know what’s working.</h2>
              <p className="mk-sub">
                Your response rate, interview rate and how long companies take to reply, plus a funnel and a
                breakdown of which sources lead to interviews. Spend your next hour where it counts.
              </p>
              <ul className="mk-checks">
                <li><Check /> Built from the full history of every application</li>
                <li><Check /> Every chart has a table view</li>
              </ul>
            </div>
            <div className="mk-row-visual mk-visual-soft">
              <div className="mk-panel mk-panel-wide">
                <Shot name="insights-panel" dark width={756} height={317} alt="Applications per week over the last 12 weeks, with the weekly average marked" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mk-section">
        <div className="mk-container">
          <header className="mk-section-head">
            <p className="mk-eyebrow">The details</p>
            <h2 className="mk-h2">Small things that add up.</h2>
          </header>
          <div className="mk-grid">
            {SMALL_FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="mk-feature">
                <span className="mk-icon">
                  <Icon />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
          <p className="mk-more">
            <Link className="link" to="/features">
              See every feature <ArrowRight />
            </Link>
          </p>
        </div>
      </section>

      <section className="mk-section">
        <div className="mk-container">
          <header className="mk-section-head">
            <p className="mk-eyebrow">How it works</p>
            <h2 className="mk-h2">Up and running in a minute.</h2>
          </header>
          <ol className="mk-steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="mk-step-num">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mk-section">
        <div className="mk-container mk-faq-teaser">
          <header className="mk-section-head mk-left">
            <p className="mk-eyebrow">Questions</p>
            <h2 className="mk-h2">Good to know.</h2>
            <p className="mk-sub">
              <Link className="link" to="/faq">
                Read all the answers <ArrowRight />
              </Link>
            </p>
          </header>
          <div className="mk-faq">
            {FAQS.slice(0, 4).map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <FinalCta />
    </>
  )
}

export function FinalCta() {
  return (
    <section className="mk-section">
      <div className="mk-container">
        <div className="mk-cta-band">
          <h2 className="mk-h2">Your next offer starts with the next application.</h2>
          <p className="mk-sub">Set up your board in a minute. It’s free, and your data is always yours.</p>
          <CtaButtons />
        </div>
      </div>
    </section>
  )
}
