import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import AppShell from './components/AppShell'
import { Logo } from './components/Chrome'
import { AuthProvider } from './lib/auth'
import { useAuth } from './lib/auth-context'
import { marketingRoutes } from './marketing/routes'
import AuthPage from './pages/AuthPage'
import BoardPage from './pages/BoardPage'

// The board is the signed-in landing page; other app pages load on first visit.
const ListPage = lazy(() => import('./pages/ListPage'))
const AgendaPage = lazy(() => import('./pages/AgendaPage'))
const InsightsPage = lazy(() => import('./pages/InsightsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

const page = (el: ReactNode) => <Suspense fallback={null}>{el}</Suspense>

function Splash() {
  return (
    <div className="splash" aria-busy>
      <Logo size={30} />
    </div>
  )
}

function SignedIn({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  if (status === 'loading') return <Splash />
  return status === 'signed-in' ? children : <Navigate to="/login" replace />
}

function SignedOut({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  if (status === 'loading') return <Splash />
  return status === 'signed-out' ? children : <Navigate to="/board" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public site: shown to everyone; the nav offers "Open app" when signed in. */}
          {marketingRoutes()}
          <Route path="/login" element={<SignedOut><AuthPage mode="login" /></SignedOut>} />
          <Route path="/register" element={<SignedOut><AuthPage mode="register" /></SignedOut>} />
          <Route element={<SignedIn><AppShell /></SignedIn>}>
            <Route path="/board" element={<BoardPage />} />
            <Route path="/applications" element={page(<ListPage />)} />
            <Route path="/agenda" element={page(<AgendaPage />)} />
            <Route path="/insights" element={page(<InsightsPage />)} />
            <Route path="/settings" element={page(<SettingsPage />)} />
          </Route>
          <Route path="*" element={<Navigate to="/board" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
