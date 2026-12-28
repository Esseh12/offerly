import { CircleAlert, Download, Monitor, Moon, Sun } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '../components/Chrome'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { formatDate } from '../lib/format'
import { useTheme } from '../lib/theme'

export default function SettingsPage() {
  const { user, setUser } = useAuth()
  const [theme, setTheme] = useTheme()
  const [name, setName] = useState(user?.full_name ?? '')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'profile' | 'password' | 'export' | null>(null)

  async function saveProfile(e: FormEvent) {
    e.preventDefault()
    setBusy('profile')
    try {
      setUser(await api.updateMe({ full_name: name.trim() || null }))
      toast.success('Profile updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setBusy(null)
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    setPwError(null)
    setBusy('password')
    try {
      await api.changePassword(current, next)
      setCurrent('')
      setNext('')
      toast.success('Password changed', { description: 'Other devices have been signed out.' })
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not change password')
    } finally {
      setBusy(null)
    }
  }

  async function exportCsv() {
    setBusy('export')
    try {
      const url = URL.createObjectURL(await api.exportCsv())
      const a = document.createElement('a')
      a.href = url
      a.download = `offerly-applications-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="page">
      <PageHeader title="Settings" subtitle={user && `Signed in as ${user.email} · member since ${formatDate(user.created_at, { year: true })}`} />
      <div className="page-body settings">
        <SettingsSection title="Profile" description="How you appear in Offerly.">
          <form className="stack" onSubmit={saveProfile}>
            <label className="field">
              <span>Full name</span>
              <input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="field">
              <span>Email</span>
              <input className="input" value={user?.email ?? ''} disabled />
            </label>
            <div>
              <button className="btn btn-primary" disabled={busy === 'profile' || name === (user?.full_name ?? '')}>
                Save
              </button>
            </div>
          </form>
        </SettingsSection>

        <SettingsSection title="Appearance" description="Follow your system, or pick one.">
          <div className="theme-picker" role="radiogroup" aria-label="Theme">
            {(
              [
                ['system', 'System', Monitor],
                ['light', 'Light', Sun],
                ['dark', 'Dark', Moon],
              ] as const
            ).map(([value, label, Icon]) => (
              <button key={value} role="radio" aria-checked={theme === value} onClick={() => setTheme(value)}>
                <span className={`theme-swatch theme-${value}`} />
                <span className="row" style={{ gap: 6 }}>
                  <Icon size={14} /> {label}
                </span>
              </button>
            ))}
          </div>
        </SettingsSection>

        <SettingsSection title="Password" description="Changing it signs you out everywhere else.">
          <form className="stack" onSubmit={changePassword}>
            <label className="field">
              <span>Current password</span>
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                required
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </label>
            <label className="field">
              <span>New password</span>
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
              <span className="field-hint">At least 8 characters.</span>
            </label>
            {pwError && (
              <div className="alert alert-error">
                <CircleAlert />
                <span>{pwError}</span>
              </div>
            )}
            <div>
              <button className="btn" disabled={busy === 'password'}>
                Change password
              </button>
            </div>
          </form>
        </SettingsSection>

        <SettingsSection title="Your data" description="Everything you've tracked, as a spreadsheet.">
          <div>
            <button className="btn" onClick={exportCsv} disabled={busy === 'export'}>
              <Download /> Export applications (CSV)
            </button>
          </div>
        </SettingsSection>
      </div>
    </div>
  )
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="settings-section">
      <div>
        <h2>{title}</h2>
        <p className="muted small">{description}</p>
      </div>
      <div className="card card-pad">{children}</div>
    </section>
  )
}
