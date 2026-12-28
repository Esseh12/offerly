import {
  Bell,
  CalendarDays,
  Command,
  Contact,
  Download,
  Flame,
  Funnel,
  GripVertical,
  History,
  KeyRound,
  LayoutList,
  Link2,
  ListChecks,
  ListFilter,
  Lock,
  MoonStar,
  Search,
  ShieldCheck,
  SquareKanban,
  TableProperties,
  Target,
  Timer,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react'
import { useSeo } from '../lib/seo'
import { PAGES } from './content'
import { FinalCta } from './HomePage'
import { AutofillMock, BrowserFrame, Shot } from './visuals'

type Feature = { icon: LucideIcon; title: string; text: string }
type Group = { id: string; eyebrow: string; title: string; sub: string; features: Feature[]; visual?: 'autofill' | 'board' | 'insights' }

const GROUPS: Group[] = [
  {
    id: 'capture',
    eyebrow: 'Capture',
    title: 'Get roles in without the busywork.',
    sub: 'The fastest tracker is the one you don’t have to type into.',
    visual: 'autofill',
    features: [
      {
        icon: WandSparkles,
        title: 'Job-link autofill',
        text: 'Paste a Greenhouse, Lever, Ashby, Workday or LinkedIn link and the company, role and location fill in.',
      },
      {
        icon: Link2,
        title: 'Works on most careers pages',
        text: 'Reads the standard JobPosting data and page tags most careers sites publish.',
      },
      {
        icon: ListFilter,
        title: 'Source tracking',
        text: 'Note where each role came from (referral, LinkedIn, a recruiter) to compare them later.',
      },
    ],
  },
  {
    id: 'organize',
    eyebrow: 'Organize',
    title: 'Your whole search, at a glance.',
    sub: 'A board for momentum, a table for detail. Same data, always in sync.',
    visual: 'board',
    features: [
      {
        icon: SquareKanban,
        title: 'Drag-and-drop board',
        text: 'Wishlist, Applied, Interviewing, Offer and Rejected. Move a card and it saves instantly.',
      },
      {
        icon: GripVertical,
        title: 'Keyboard drag too',
        text: 'Pick up and move cards with the keyboard, not just the mouse.',
      },
      {
        icon: Flame,
        title: 'Priorities and salary',
        text: 'Flag the roles you want most and keep salary ranges in any currency on the card.',
      },
      {
        icon: LayoutList,
        title: 'List view',
        text: 'Sort by any column and filter by status, source, work mode or priority.',
      },
      {
        icon: Search,
        title: 'Instant search',
        text: 'Find any application by company, role or location as you type.',
      },
      {
        icon: Command,
        title: 'Command palette',
        text: 'Press ⌘K or Ctrl K to open any application or jump to any page.',
      },
    ],
  },
  {
    id: 'follow-through',
    eyebrow: 'Follow through',
    title: 'Stay on top of every conversation.',
    sub: 'The work between applying and an offer, organized for you.',
    features: [
      {
        icon: CalendarDays,
        title: 'Interview scheduling',
        text: 'Log the type, time, length, location and interviewers. The card moves to Interviewing for you.',
      },
      {
        icon: ListChecks,
        title: 'Tasks with due dates',
        text: 'Follow-ups, prep and thank-you notes, attached to the role they belong to.',
      },
      {
        icon: Bell,
        title: 'One agenda',
        text: 'Upcoming interviews by day next to tasks grouped by overdue, today, this week and later.',
      },
      {
        icon: Contact,
        title: 'Contacts',
        text: 'Keep the recruiter’s and hiring manager’s names and emails with the role.',
      },
      {
        icon: History,
        title: 'Activity timeline',
        text: 'Every status change, interview and completed task, in order.',
      },
    ],
  },
  {
    id: 'learn',
    eyebrow: 'Learn',
    title: 'Insights that change what you do next.',
    sub: 'Built from the full history of every application, not just where it is today.',
    visual: 'insights',
    features: [
      {
        icon: Target,
        title: 'Response and interview rates',
        text: 'The share of applications that heard back, and the share that reached an interview.',
      },
      {
        icon: Timer,
        title: 'Time to reply',
        text: 'How many days companies take to respond, on average.',
      },
      {
        icon: Funnel,
        title: 'Funnel',
        text: 'Applied, heard back, interviewed, offer, with the conversion between each step.',
      },
      {
        icon: TableProperties,
        title: 'Best sources',
        text: 'Which channels lead to interviews. Every chart also has a table view.',
      },
    ],
  },
  {
    id: 'your-data',
    eyebrow: 'Your data',
    title: 'Private and portable.',
    sub: 'Your job search is personal. Offerly treats it that way.',
    features: [
      {
        icon: Download,
        title: 'CSV export',
        text: 'Download every application, every field, any time. Opens cleanly in Excel and Sheets.',
      },
      {
        icon: Lock,
        title: 'Only you see it',
        text: 'Every request is checked against your account. No ads, no third-party trackers.',
      },
      {
        icon: KeyRound,
        title: 'Strong password storage',
        text: 'Passwords are hashed with Argon2, and logins are rate-limited.',
      },
      {
        icon: ShieldCheck,
        title: 'Safe sessions',
        text: 'Short-lived tokens and an httpOnly refresh cookie that rotates. Reuse signs every session out.',
      },
      {
        icon: MoonStar,
        title: 'Light and dark',
        text: 'Follows your system, or pick the theme you prefer.',
      },
    ],
  },
]

function Visual({ kind }: { kind: NonNullable<Group['visual']> }) {
  if (kind === 'autofill') {
    return (
      <div className="mk-visual-soft mk-visual-wide">
        <AutofillMock />
      </div>
    )
  }
  return (
    <BrowserFrame url={`offerly.app/${kind}`}>
      <Shot
        name={kind}
        dark
        width={1440}
        height={900}
        alt={kind === 'board' ? 'The Offerly board' : 'Offerly insights: rates, funnel and sources'}
      />
    </BrowserFrame>
  )
}

export default function FeaturesPage() {
  useSeo({ ...PAGES.features, index: true })

  return (
    <>
      <section className="mk-hero mk-hero-compact">
        <div className="mk-container mk-hero-inner">
          <p className="mk-pill">
            <span className="mk-pill-dot" /> Features
          </p>
          <h1 className="mk-display">Everything you need to run a focused job search.</h1>
          <p className="mk-lead">
            From the first link you paste to the offer you sign: capture roles fast, keep every conversation
            moving, and learn what works.
          </p>
          <nav className="mk-toc" aria-label="On this page">
            {GROUPS.map((g) => (
              <a key={g.id} href={`#${g.id}`}>
                {g.eyebrow}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="mk-section mk-group" aria-labelledby={`${g.id}-title`}>
          <div className="mk-container">
            <header className="mk-section-head mk-left">
              <p className="mk-eyebrow">{g.eyebrow}</p>
              <h2 id={`${g.id}-title`} className="mk-h2">
                {g.title}
              </h2>
              <p className="mk-sub">{g.sub}</p>
            </header>
            {g.visual && (
              <div className="mk-group-visual">
                <Visual kind={g.visual} />
              </div>
            )}
            <div className="mk-grid">
              {g.features.map(({ icon: Icon, title, text }) => (
                <div key={title} className="mk-feature">
                  <span className="mk-icon">
                    <Icon />
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}

      <FinalCta />
    </>
  )
}
