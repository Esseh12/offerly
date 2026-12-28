import { ArrowRight } from 'lucide-react'
import { useContext, useEffect, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { Logo } from '../components/Chrome'
import { AuthContext } from '../lib/auth-context'

const NAV = [
  { to: '/features', label: 'Features' },
  { to: '/faq', label: 'FAQ' },
]

const YEAR = new Date().getFullYear()

/** "Try the live demo" signs straight into the shared demo account. */
export const DEMO_HREF = '/login?demo=1'

function Brand() {
  return (
    <Link to="/" className="mk-brand" aria-label="Offerly home">
      <Logo size={26} />
      <span>Offerly</span>
    </Link>
  )
}

export function CtaButtons({ size = 'lg', children }: { size?: 'lg' | 'md'; children?: ReactNode }) {
  // Context, not useAuth(): the prerender runs without an AuthProvider.
  const signedIn = useContext(AuthContext)?.status === 'signed-in'
  const cls = size === 'lg' ? 'btn btn-lg' : 'btn'
  return (
    <div className="mk-ctas">
      {signedIn ? (
        <Link className={`${cls} btn-primary`} to="/board">
          Open your board <ArrowRight />
        </Link>
      ) : (
        <>
          <Link className={`${cls} btn-primary`} to="/register">
            Start tracking for free <ArrowRight />
          </Link>
          <Link className={cls} to={DEMO_HREF}>
            Try the live demo
          </Link>
        </>
      )}
      {children}
    </div>
  )
}

export default function MarketingLayout() {
  const auth = useContext(AuthContext)
  const signedIn = auth?.status === 'signed-in'
  const { pathname } = useLocation()

  // A new page starts at the top, like a normal website.
  // Braces matter: newer browsers return a Promise from scrollTo, and an effect may only return a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="mk">
      <a className="mk-skip" href="#content">
        Skip to content
      </a>
      <header className="mk-header">
        <div className="mk-container mk-header-inner">
          <Brand />
          <nav className="mk-nav" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className="mk-nav-link">
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="mk-header-actions">
            {signedIn ? (
              <Link className="btn btn-primary" to="/board">
                Open app
              </Link>
            ) : (
              <>
                <Link className="btn btn-ghost mk-login" to="/login">
                  Log in
                </Link>
                <Link className="btn btn-primary" to="/register">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="content">
        <Outlet />
      </main>

      <footer className="mk-footer">
        <div className="mk-container mk-footer-inner">
          <div className="mk-footer-brand">
            <Brand />
            <p>The calm, free job application tracker. From wishlist to offer.</p>
          </div>
          <nav className="mk-footer-cols" aria-label="Footer">
            <div>
              <h2>Product</h2>
              <Link to="/features">Features</Link>
              <Link to="/faq">FAQ</Link>
              <Link to={DEMO_HREF}>Live demo</Link>
            </div>
            <div>
              <h2>Account</h2>
              <Link to="/register">Create an account</Link>
              <Link to="/login">Log in</Link>
            </div>
          </nav>
        </div>
        <div className="mk-container mk-footer-base">
          <span>© {YEAR} Offerly</span>
          <span>Your data stays yours. Export it anytime.</span>
        </div>
      </footer>
    </div>
  )
}
