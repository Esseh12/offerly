import {
  CalendarDays,
  ChartColumn,
  ChevronsUpDown,
  LogOut,
  Monitor,
  Moon,
  Plus,
  Rows3,
  Search,
  Settings,
  SquareKanban,
  Sun,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useSearchParams } from 'react-router'
import { useAuth } from '../lib/auth-context'
import { isTyping, modKey } from '../lib/platform'
import { useInsights } from '../lib/queries'
import { useTheme, type ThemePref } from '../lib/theme'
import type { ApplicationInput } from '../lib/types'
import { UIContext } from '../lib/ui-context'
import ApplicationSheet from './ApplicationSheet'
import { Logo } from './Chrome'
import CommandPalette from './CommandPalette'
import NewApplicationDialog from './NewApplicationDialog'
import { Avatar, Kbd } from './ui/bits'
import { Menu } from './ui/Menu'

const NAV = [
  { to: '/board', label: 'Board', icon: SquareKanban },
  { to: '/applications', label: 'Applications', icon: Rows3 },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/insights', label: 'Insights', icon: ChartColumn },
]

const THEMES: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

export default function AppShell() {
  const { user, logout } = useAuth()
  const [theme, setTheme] = useTheme()
  const [params, setParams] = useSearchParams()
  const [newPrefill, setNewPrefill] = useState<Partial<ApplicationInput> | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const insights = useInsights()

  const appId = Number(params.get('app')) || null

  const openApp = useCallback(
    (id: number) =>
      setParams((p) => {
        p.set('app', String(id))
        return p
      }),
    [setParams],
  )
  const closeApp = useCallback(
    () =>
      setParams((p) => {
        p.delete('app')
        return p
      }),
    [setParams],
  )

  const ui = useMemo(
    () => ({ openNew: (prefill = {}) => setNewPrefill(prefill), openApp, openPalette: () => setPaletteOpen(true) }),
    [openApp],
  )

  // Global shortcuts: ⌘K / Ctrl+K opens the palette, N starts a new application.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      } else if (e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e)) {
        if (document.querySelector('dialog[open]')) return
        e.preventDefault()
        setNewPrefill({})
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const agendaBadge = (insights.data?.overdue_tasks ?? 0) + (insights.data?.upcoming_interviews ?? 0)
  const name = user?.full_name || user?.email || ''

  const accountMenu = (close: () => void) => (
    <>
      <div className="menu-label menu-account">
        <span className="truncate account-name">{user?.full_name || 'Your account'}</span>
        <span className="truncate account-email">{user?.email}</span>
      </div>
      <div className="menu-label">Theme</div>
      {THEMES.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          className="menu-item"
          role="menuitemradio"
          aria-checked={theme === value}
          onClick={() => {
            setTheme(value)
            close()
          }}
        >
          <Icon />
          {label}
          {theme === value && <span className="check">●</span>}
        </button>
      ))}
      <div className="menu-sep" />
      <button className="menu-item" role="menuitem" onClick={logout}>
        <LogOut />
        Log out
      </button>
    </>
  )

  return (
    <UIContext.Provider value={ui}>
      <div className="shell">
        <aside className="sidebar">
          <div className="sidebar-brand">
            <Logo />
            <span>Offerly</span>
          </div>

          <button className="sidebar-search" onClick={() => setPaletteOpen(true)}>
            <Search />
            <span>Search…</span>
            <span className="row" style={{ gap: 3, marginLeft: 'auto' }}>
              <Kbd>{modKey}</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>

          <nav className="sidebar-nav" aria-label="Main">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className="nav-item">
                <Icon />
                <span>{label}</span>
                {to === '/agenda' && agendaBadge > 0 && <span className="nav-badge">{agendaBadge}</span>}
              </NavLink>
            ))}
          </nav>

          <button className="btn btn-primary btn-block sidebar-new" onClick={() => setNewPrefill({})}>
            <Plus />
            New application
            <Kbd>N</Kbd>
          </button>

          <div className="sidebar-foot">
            <NavLink to="/settings" className="nav-item">
              <Settings />
              <span>Settings</span>
            </NavLink>
            <Menu
              direction="up"
              align="left"
              trigger={(t) => (
                <button className="account" {...t}>
                  <Avatar name={name} size={26} />
                  <span className="grow" style={{ textAlign: 'left' }}>
                    <span className="truncate account-name">{user?.full_name || 'Your account'}</span>
                    <span className="truncate account-email">{user?.email}</span>
                  </span>
                  <ChevronsUpDown className="subtle" />
                </button>
              )}
            >
              {accountMenu}
            </Menu>
          </div>
        </aside>

        {/* Phones: a slim top bar and a bottom tab bar replace the sidebar. */}
        <header className="mobile-bar">
          <NavLink to="/board" className="mobile-brand" aria-label="Offerly home">
            <Logo size={24} />
            <span>Offerly</span>
          </NavLink>
          <button className="mobile-action" aria-label="Search" onClick={() => setPaletteOpen(true)}>
            <Search />
          </button>
          <button
            className="mobile-action mobile-new"
            aria-label="New application"
            onClick={() => setNewPrefill({})}
          >
            <Plus />
          </button>
          <Menu
            align="right"
            trigger={(t) => (
              <button className="mobile-avatar" aria-label="Account and theme" {...t}>
                <Avatar name={name} size={30} />
              </button>
            )}
          >
            {accountMenu}
          </Menu>
        </header>

        <main className="main">
          <Outlet />
        </main>

        <nav className="tab-bar" aria-label="Main">
          {[...NAV, { to: '/settings', label: 'Settings', icon: Settings }].map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className="tab-bar-item">
              <span className="tab-bar-icon">
                <Icon />
                {to === '/agenda' && agendaBadge > 0 && <span className="tab-bar-badge">{agendaBadge}</span>}
              </span>
              <span>{label === 'Applications' ? 'List' : label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <NewApplicationDialog
        prefill={newPrefill}
        onClose={() => setNewPrefill(null)}
        onCreated={(id) => {
          setNewPrefill(null)
          openApp(id)
        }}
      />
      <ApplicationSheet id={appId} onClose={closeApp} />
    </UIContext.Provider>
  )
}

