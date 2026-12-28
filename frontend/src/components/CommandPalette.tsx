import { Command } from 'cmdk'
import { CalendarDays, ChartColumn, CornerDownLeft, Plus, Rows3, Search, Settings, SquareKanban } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { STATUS_LABEL } from '../lib/meta'
import { useApplications } from '../lib/queries'
import { useUI } from '../lib/ui-context'
import { Avatar, Kbd } from './ui/bits'
import { Modal } from './ui/Modal'

const PAGES = [
  { label: 'Board', to: '/board', icon: SquareKanban },
  { label: 'Applications', to: '/applications', icon: Rows3 },
  { label: 'Agenda', to: '/agenda', icon: CalendarDays },
  { label: 'Insights', to: '/insights', icon: ChartColumn },
  { label: 'Settings', to: '/settings', icon: Settings },
]

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} label="Command menu" className="palette">
      {open && <Palette onClose={onClose} />}
    </Modal>
  )
}

function Palette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const ui = useUI()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 150)
    return () => clearTimeout(t)
  }, [search])

  const results = useApplications({ q: q || undefined, limit: 8, sort: '-updated_at' })
  const term = search.trim().toLowerCase()
  const pages = PAGES.filter((p) => p.label.toLowerCase().includes(term))
  const showNew = !term || 'new application add'.includes(term)

  const run = (fn: () => void) => {
    onClose()
    fn()
  }

  return (
    <Command shouldFilter={false} loop label="Command menu">
      <div className="palette-input">
        <Search />
        <Command.Input value={search} onValueChange={setSearch} placeholder="Search applications or jump to…" autoFocus />
        <Kbd>Esc</Kbd>
      </div>
      <Command.List className="palette-list">
        <Command.Empty className="palette-empty">No matches for “{search}”</Command.Empty>

        {(results.data?.items.length ?? 0) > 0 && (
          <Command.Group heading={q ? 'Applications' : 'Recently updated'}>
            {results.data!.items.map((a) => (
              <Command.Item key={a.id} value={`app-${a.id}`} onSelect={() => run(() => ui.openApp(a.id))}>
                <Avatar name={a.company} size={22} />
                <span className="truncate">
                  <strong>{a.company}</strong> <span className="muted">{a.role}</span>
                </span>
                <span className="palette-meta" data-status={a.status}>
                  <span className="dot" />
                  {STATUS_LABEL[a.status]}
                </span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {(showNew || pages.length > 0) && (
          <Command.Group heading="Go to">
            {showNew && (
              <Command.Item value="new" onSelect={() => run(() => ui.openNew())}>
                <Plus /> New application
                <span className="palette-meta">
                  <Kbd>N</Kbd>
                </span>
              </Command.Item>
            )}
            {pages.map((p) => (
              <Command.Item key={p.to} value={p.to} onSelect={() => run(() => navigate(p.to))}>
                <p.icon /> {p.label}
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
      <div className="palette-foot">
        <span className="row" style={{ gap: 4 }}>
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> navigate
        </span>
        <span className="row" style={{ gap: 4 }}>
          <Kbd>
            <CornerDownLeft size={10} />
          </Kbd>
          open
        </span>
      </div>
    </Command>
  )
}
