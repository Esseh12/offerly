// Copy and metadata for the public marketing pages. Shared by the pages and the build-time prerender,
// so the static HTML and the live app always say the same thing.

export type PageMeta = { path: string; title?: string; description: string }

export const PAGES = {
  home: {
    path: '/',
    description:
      'Offerly is a free job application tracker. Keep every role on a kanban board, never miss an interview ' +
      'or follow-up, and see which applications get replies. Paste a job link to autofill.',
  },
  features: {
    path: '/features',
    title: 'Features',
    description:
      'Job-link autofill, a drag-and-drop pipeline, interview and follow-up agenda, response-rate insights, ' +
      'CSV export and a keyboard-first interface. Everything Offerly does to keep your job search moving.',
  },
  faq: {
    path: '/faq',
    title: 'Frequently asked questions',
    description:
      'Answers about Offerly, the free job application tracker: pricing, job-link autofill, how insights are ' +
      'calculated, exporting your data, privacy and security.',
  },
} satisfies Record<string, PageMeta>

export const MARKETING_PATHS = Object.values(PAGES).map((p) => p.path)

/** Job sites whose links autofill understands. */
export const AUTOFILL_SOURCES = ['Greenhouse', 'Lever', 'Ashby', 'Workday', 'LinkedIn']

export type Faq = { q: string; a: string }

export const FAQS: Faq[] = [
  {
    q: 'Is Offerly free?',
    a: 'Yes. Every feature is available on a free account, and you never need a credit card.',
  },
  {
    q: 'Can I try it before signing up?',
    a:
      'Yes. "Try the live demo" signs you into a sample account with 42 applications, interviews and tasks, ' +
      'so you can click around the board, agenda and insights. The demo account is shared, so keep anything ' +
      'personal for your own account.',
  },
  {
    q: 'Which job links can it autofill?',
    a:
      `Links from ${AUTOFILL_SOURCES.slice(0, -1).join(', ')} and ${AUTOFILL_SOURCES.at(-1)} job pages, plus ` +
      'any careers page that publishes standard JobPosting structured data. If a page can’t be read, Offerly ' +
      'tells you and you fill in the details yourself. Nothing is lost.',
  },
  {
    q: 'How is my response rate calculated?',
    a:
      'Out of everything you’ve applied to, it’s the share that heard back: moved on to interviews, got an ' +
      'offer, or was rejected. A rejection is still a reply. Offerly keeps the full history of every status ' +
      'change, so a role that reached interviews and was later rejected still counts as an interview.',
  },
  {
    q: 'Can I track interviews and follow-ups?',
    a:
      'Yes. Schedule interviews with the type, time, length, location and interviewers. Scheduling one on an ' +
      'applied role moves it to Interviewing for you. Tasks with due dates show up in the Agenda, and overdue ' +
      'ones are flagged.',
  },
  {
    q: 'Can I export my data?',
    a:
      'Any time. The Applications page exports a CSV with every field: company, role, status, priority, ' +
      'location, salary, source, dates, link and notes. It opens cleanly in Excel, Numbers and Google Sheets.',
  },
  {
    q: 'Who can see my applications?',
    a:
      'Only you. Every request is checked against your account, and Offerly has no ads and no third-party ' +
      'trackers.',
  },
  {
    q: 'How are my password and sessions protected?',
    a:
      'Passwords are hashed with Argon2. Sessions use a short-lived token kept in memory plus a refresh ' +
      'token in an httpOnly cookie that scripts can’t read. The refresh token rotates on every use, and if ' +
      'an old one is ever reused, every session is signed out. Logins are rate-limited, and changing your ' +
      'password signs out your other devices.',
  },
  {
    q: 'Does it work on my phone?',
    a: 'Offerly runs in any modern browser, and the layout adapts to smaller screens.',
  },
  {
    q: 'Are there keyboard shortcuts?',
    a:
      'Press N for a new application, Ctrl K (⌘K on Mac) to search or jump anywhere, and Ctrl/⌘ Enter to ' +
      'save a form. There’s a dark mode too: it follows your system, or pick one from the account menu.',
  },
]
