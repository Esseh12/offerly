import { ArrowDown, ArrowUp, CalendarClock, Download, Plus, Rows3, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '../components/Chrome'
import { PriorityBars } from '../components/ApplicationFields'
import { Avatar, Empty, Skeleton, StatusPill } from '../components/ui/bits'
import { api } from '../lib/api'
import { formatDate, formatDay, formatMoney, relativeTime } from '../lib/format'
import { STATUS_LABEL, WORK_MODE_LABEL } from '../lib/meta'
import { useApplications, useSources } from '../lib/queries'
import { STATUSES, WORK_MODES, type Status, type WorkMode } from '../lib/types'
import { useUI } from '../lib/ui-context'

const PAGE = 25

type SortKey = 'company' | 'date_applied' | 'updated_at'
const SORT_PARAM: Record<SortKey, { asc: string; desc: string }> = {
  company: { asc: 'company', desc: 'company' },
  date_applied: { asc: 'date_applied', desc: '-date_applied' },
  updated_at: { asc: '-updated_at', desc: '-updated_at' },
}

function SortHeader({
  k,
  sort,
  onSort,
  children,
}: {
  k: SortKey
  sort: { key: SortKey; dir: 'asc' | 'desc' }
  onSort: (k: SortKey) => void
  children: string
}) {
  const active = sort.key === k
  return (
    <th aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button className="th-sort" onClick={() => onSort(k)}>
        {children}
        {active && (sort.dir === 'asc' && k !== 'updated_at' ? <ArrowUp /> : <ArrowDown />)}
      </button>
    </th>
  )
}

export default function ListPage() {
  const ui = useUI()
  const sources = useSources()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [statuses, setStatuses] = useState<Status[]>([])
  const [source, setSource] = useState('')
  const [mode, setMode] = useState<WorkMode | ''>('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'updated_at', dir: 'desc' })
  const [offset, setOffset] = useState(0)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim())
      setOffset(0)
    }, 250)
    return () => clearTimeout(t)
  }, [search])

  const list = useApplications({
    q: q || undefined,
    status: statuses.length ? statuses : undefined,
    source: source || undefined,
    work_mode: mode || undefined,
    sort: SORT_PARAM[sort.key][sort.dir],
    limit: PAGE,
    offset,
  })

  const filtering = Boolean(q || statuses.length || source || mode)
  const total = list.data?.total ?? 0

  function toggleStatus(s: Status) {
    setStatuses((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))
    setOffset(0)
  }

  function clearFilters() {
    setSearch('')
    setQ('')
    setStatuses([])
    setSource('')
    setMode('')
    setOffset(0)
  }

  function sortBy(key: SortKey) {
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : key === 'company' ? 'asc' : 'desc' }))
    setOffset(0)
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const blob = await api.exportCsv()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `offerly-applications-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Exported to CSV')
    } catch {
      toast.error('Export failed')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="page">
      <PageHeader title="Applications" subtitle={list.isLoading ? '\u00a0' : `${total} ${filtering ? 'matching' : 'in total'}`}>
        <button className="btn" onClick={exportCsv} disabled={exporting}>
          <Download /> Export CSV
        </button>
      </PageHeader>

      <div className="page-body">
        <div className="toolbar">
          <div className="input-group search-box">
            <Search />
            <input
              className="input"
              type="search"
              placeholder="Search company, role, location…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="filter-chips" role="group" aria-label="Filter by status">
            {STATUSES.map((s) => (
              <button
                key={s}
                className="filter-chip"
                data-status={s}
                aria-pressed={statuses.includes(s)}
                onClick={() => toggleStatus(s)}
              >
                <span className="dot" />
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
          <select
            className="select select-sm"
            style={{ width: 'auto' }}
            value={source}
            onChange={(e) => {
              setSource(e.target.value)
              setOffset(0)
            }}
            aria-label="Source"
          >
            <option value="">All sources</option>
            {sources.data?.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            className="select select-sm"
            style={{ width: 'auto' }}
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as WorkMode | '')
              setOffset(0)
            }}
            aria-label="Work mode"
          >
            <option value="">Any work mode</option>
            {WORK_MODES.map((m) => (
              <option key={m} value={m}>
                {WORK_MODE_LABEL[m]}
              </option>
            ))}
          </select>
          {filtering && (
            <button className="btn btn-ghost btn-sm" onClick={clearFilters}>
              <X /> Clear
            </button>
          )}
        </div>

        <div className="card table-card">
          {list.isLoading ? (
            <div className="stack" style={{ padding: 16, gap: 10 }}>
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} h={36} />
              ))}
            </div>
          ) : total === 0 ? (
            <Empty
              icon={Rows3}
              title={filtering ? 'Nothing matches those filters' : 'No applications yet'}
              action={
                filtering ? (
                  <button className="btn" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={() => ui.openNew()}>
                    <Plus /> New application
                  </button>
                )
              }
            >
              {filtering ? 'Try a different search or remove a filter.' : 'Everything you add will be listed here.'}
            </Empty>
          ) : (
            <div className="table-scroll">
              <table className={`table ${list.isPlaceholderData ? 'stale' : ''}`}>
                <thead>
                  <tr>
                    <SortHeader k="company" sort={sort} onSort={sortBy}>
                      Company
                    </SortHeader>
                    <th>Status</th>
                    <SortHeader k="date_applied" sort={sort} onSort={sortBy}>
                      Applied
                    </SortHeader>
                    <th>Location</th>
                    <th className="right">Salary</th>
                    <th>Source</th>
                    <th>Next up</th>
                    <SortHeader k="updated_at" sort={sort} onSort={sortBy}>
                      Updated
                    </SortHeader>
                  </tr>
                </thead>
                <tbody>
                  {list.data!.items.map((a) => (
                    <tr
                      key={a.id}
                      tabIndex={0}
                      onClick={() => ui.openApp(a.id)}
                      onKeyDown={(e) => e.key === 'Enter' && ui.openApp(a.id)}
                    >
                      <td>
                        <div className="cell-company">
                          <Avatar name={a.company} size={28} />
                          <div className="grow">
                            <div className="row" style={{ gap: 6 }}>
                              <strong className="truncate">{a.company}</strong>
                              {a.priority !== 'medium' && <PriorityBars priority={a.priority} />}
                            </div>
                            <div className="muted small truncate">{a.role}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusPill status={a.status} />
                      </td>
                      <td className="nowrap num">{formatDate(a.date_applied)}</td>
                      <td className="muted truncate-cell">
                        {[a.location, a.work_mode && a.location !== 'Remote' ? WORK_MODE_LABEL[a.work_mode] : null]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </td>
                      <td className="right num nowrap">{formatMoney(a.salary_min, a.salary_max, a.salary_currency) ?? '—'}</td>
                      <td className="muted nowrap">{a.source ?? '—'}</td>
                      <td className="nowrap">
                        {a.next_interview_at ? (
                          <span className="chip chip-accent">
                            <CalendarClock /> {formatDay(a.next_interview_at)}
                          </span>
                        ) : a.open_task_count ? (
                          <span className="chip">
                            {a.open_task_count} task{a.open_task_count === 1 ? '' : 's'}
                          </span>
                        ) : (
                          <span className="subtle">—</span>
                        )}
                      </td>
                      <td className="subtle nowrap small">{relativeTime(a.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {total > PAGE && (
            <div className="table-foot">
              <span className="muted small num">
                {offset + 1}–{Math.min(offset + PAGE, total)} of {total}
              </span>
              <div className="row">
                <button className="btn btn-sm" disabled={offset === 0} onClick={() => setOffset(offset - PAGE)}>
                  Previous
                </button>
                <button className="btn btn-sm" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
