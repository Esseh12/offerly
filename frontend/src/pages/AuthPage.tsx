import { CalendarClock, ChartColumn, CircleAlert, WandSparkles } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Logo } from '../components/Chrome'
import { useAuth } from '../lib/auth-context'
import { useSeo } from '../lib/seo'

const DEMO = { email: 'demo@offerly.dev', password: 'offerly-demo' }

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const isLogin = mode === 'login'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The auth pages are Offerly's public face, so they are the ones search engines index.
  useSeo(
    isLogin
      ? {
          title: 'Log in',
          description: 'Log in to Offerly to see your job applications, interviews, follow-ups and insights.',
          path: '/login',
          index: true,
        }
      : {
          title: 'Create your free account',
          description:
            'Sign up for Offerly, the free job application tracker: a kanban board for every role, ' +
            'an interview agenda, follow-up reminders and insights on what gets replies.',
          path: '/register',
          index: true,
        },
  )

  async function go(fn: () => Promise<void>) {
    setError(null)
    setBusy(true)
    try {
      await fn()
      navigate('/board', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  // "Try the live demo" on the marketing site links to /login?demo=1: sign straight in.
  const [params] = useSearchParams()
  const demoStarted = useRef(false)
  useEffect(() => {
    if (!isLogin || params.get('demo') !== '1' || demoStarted.current) return
    demoStarted.current = true // StrictMode runs effects twice in dev
    go(() => login(DEMO.email, DEMO.password))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, [])

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    go(() => (isLogin ? login(email, password) : register(email, password, name.trim() || null)))
  }

  return (
    <div className="auth">
      <main className="auth-form-side">
        <Link to="/" className="auth-brand" aria-label="Offerly home">
          <Logo size={26} />
          <span>Offerly</span>
        </Link>

        <div className="auth-card">
          <h1>{isLogin ? 'Welcome back' : 'Create your account'}</h1>
          <p className="muted">
            {isLogin ? 'Log in to pick up where you left off.' : 'Start tracking your search in under a minute.'}
          </p>

          <form className="stack" onSubmit={onSubmit} style={{ marginTop: 24, gap: 14 }}>
            {!isLogin && (
              <label className="field">
                <span>Name</span>
                <input
                  className="input input-lg"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                />
              </label>
            )}
            <label className="field">
              <span>Email</span>
              <input
                className="input input-lg"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoFocus
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                className="input input-lg"
                type="password"
                required
                minLength={isLogin ? undefined : 8}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isLogin ? '••••••••' : 'At least 8 characters'}
              />
            </label>

            {error && (
              <div className="alert alert-error" role="alert">
                <CircleAlert />
                <span>{error}</span>
              </div>
            )}

            <button className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? <span className="spinner" /> : null}
              {isLogin ? 'Log in' : 'Create account'}
            </button>

            {isLogin && (
              <>
                <div className="divider-label">
                  <span>or</span>
                </div>
                <button
                  type="button"
                  className="btn btn-lg"
                  disabled={busy}
                  onClick={() => go(() => login(DEMO.email, DEMO.password))}
                >
                  Explore the demo account
                </button>
              </>
            )}
          </form>

          <p className="muted small auth-switch">
            {isLogin ? (
              <>
                New to Offerly?{' '}
                <Link className="link" to="/register">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link className="link" to="/login">
                  Log in
                </Link>
              </>
            )}
          </p>
        </div>

        <p className="subtle xs">Your data stays yours. Export it anytime.</p>
      </main>

      <aside className="auth-showcase" aria-labelledby="showcase-title">
        <div className="showcase-copy">
          <p className="showcase-eyebrow">Job application tracker</p>
          <h2 id="showcase-title">Every application, from wishlist to offer.</h2>
          <p>One calm place for the roles you're chasing, the interviews on your calendar and what's working.</p>
        </div>

        {/* Illustration only: a static mock of the board. */}
        <div className="showcase-board" aria-hidden>
          {[
            { status: 'applied', label: 'Applied', cards: [['Northwind Labs', 'Backend Engineer'], ['Lumen Pay', 'Platform Engineer']] },
            { status: 'interviewing', label: 'Interviewing', cards: [['Halcyon AI', 'ML Engineer'], ['Kestrel Health', 'Data Engineer']] },
            { status: 'offer', label: 'Offer', cards: [['Brightpath', 'Senior Python Developer']] },
          ].map((col) => (
            <div key={col.status} className="showcase-col" data-status={col.status}>
              <div className="showcase-col-head">
                <span className="dot" /> {col.label}
              </div>
              {col.cards.map(([c, r], i) => (
                <div key={c} className="showcase-card" style={{ animationDelay: `${i * 120 + 200}ms` }}>
                  <strong>{c}</strong>
                  <span>{r}</span>
                  {col.status === 'interviewing' && i === 0 && (
                    <span className="chip chip-accent">
                      <CalendarClock /> Thu · 10:00
                    </span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        <ul className="showcase-points">
          <li>
            <WandSparkles /> Paste a job link, the details fill themselves in
          </li>
          <li>
            <CalendarClock /> Interviews and follow-ups in one agenda
          </li>
          <li>
            <ChartColumn /> See your response rate and best sources
          </li>
        </ul>
      </aside>
    </div>
  )
}
