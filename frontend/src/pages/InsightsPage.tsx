import { ChartColumn, Plus, Table2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { DataTable, HBars, SegmentedBar, WeeklyColumns } from '../components/charts'
import { PageHeader } from '../components/Chrome'
import { Empty, Skeleton } from '../components/ui/bits'
import { formatDate, percent } from '../lib/format'
import { STATUS_LABEL } from '../lib/meta'
import { useInsights } from '../lib/queries'
import { STATUSES } from '../lib/types'
import { useUI } from '../lib/ui-context'

const RANGES = [
  { weeks: 8, label: '8 weeks' },
  { weeks: 12, label: '12 weeks' },
  { weeks: 26, label: '6 months' },
]

const STAGE_LABEL: Record<string, string> = {
  applied: 'Applied',
  responded: 'Heard back',
  interviewing: 'Interviewed',
  offer: 'Offer',
}

export default function InsightsPage() {
  const [weeks, setWeeks] = useState(12)
  const { data, isLoading } = useInsights(weeks)
  const ui = useUI()

  if (!isLoading && data && data.total_applications === 0) {
    return (
      <div className="page">
        <PageHeader title="Insights" />
        <div className="page-body">
          <div className="card">
            <Empty
              icon={ChartColumn}
              title="Nothing to measure yet"
              action={
                <button className="btn btn-primary" onClick={() => ui.openNew()}>
                  <Plus /> Add an application
                </button>
              }
            >
              Once you've sent a few applications you'll see your response rate, funnel and best sources here.
            </Empty>
          </div>
        </div>
      </div>
    )
  }

  const sent = data?.total_applications ?? 0
  const responded = data?.funnel.find((f) => f.stage === 'responded')?.count ?? 0
  const interviewed = data?.funnel.find((f) => f.stage === 'interviewing')?.count ?? 0

  return (
    <div className="page">
      <PageHeader title="Insights" subtitle="How your search is going, and where to spend your effort.">
        <div className="segmented" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button key={r.weeks} aria-pressed={weeks === r.weeks} onClick={() => setWeeks(r.weeks)}>
              {r.label}
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="page-body">
        <section className="kpis">
          <Stat label="Applications sent" value={data ? String(sent) : null} note={data && `${data.active} still in play`} />
          <Stat
            label="Response rate"
            value={data ? percent(data.response_rate) : null}
            note={data && `${responded} of ${sent} heard back`}
          />
          <Stat
            label="Interview rate"
            value={data ? percent(data.interview_rate) : null}
            note={data && `${interviewed} reached interviews`}
          />
          <Stat
            label="Time to reply"
            value={data ? (data.avg_days_to_response === null ? '—' : `${data.avg_days_to_response} days`) : null}
            note="Average, when they reply"
          />
          <Stat label="Offers" value={data ? String(data.offers) : null} note={data && `${percent(data.offer_rate, 1)} of applications`} />
        </section>

        <div className="insights-grid">
          <ChartCard
            className="span-2"
            title="Applications per week"
            subtitle={`Last ${weeks} weeks, by the date you applied`}
            loading={isLoading}
            table={
              data && (
                <DataTable
                  head={['Week of', 'Applications']}
                  rows={data.weekly.map((w) => [formatDate(w.week_start, { year: true }), w.count])}
                />
              )
            }
          >
            {data && <WeeklyColumns data={data.weekly} />}
          </ChartCard>

          <ChartCard
            title="Funnel"
            subtitle="How far your applications get"
            loading={isLoading}
            table={
              data && (
                <DataTable
                  head={['Stage', 'Applications', 'Of applied']}
                  rows={data.funnel.map((f) => [STAGE_LABEL[f.stage], f.count, percent(sent ? f.count / sent : null)])}
                />
              )
            }
          >
            {data && (
              <HBars
                max={sent}
                rows={data.funnel.map((f, i) => {
                  const prev = i > 0 ? data.funnel[i - 1].count : null
                  const step = prev ? f.count / prev : null
                  return {
                    label: STAGE_LABEL[f.stage],
                    value: f.count,
                    sub: i === 0 ? undefined : `${percent(step)} of previous`,
                    tip: (
                      <>
                        <span className="tip-label">{STAGE_LABEL[f.stage]}</span>
                        <strong className="num">
                          {f.count} · {percent(sent ? f.count / sent : null)} of applied
                        </strong>
                      </>
                    ),
                  }
                })}
              />
            )}
          </ChartCard>

          <ChartCard
            title="Pipeline right now"
            subtitle="Every application by its current status"
            loading={isLoading}
            table={
              data && (
                <DataTable head={['Status', 'Applications']} rows={STATUSES.map((s) => [STATUS_LABEL[s], data.by_status[s]])} />
              )
            }
          >
            {data && (
              <div className="stack" style={{ gap: 18 }}>
                <SegmentedBar counts={data.by_status} />
                <div className="mini-stats">
                  <div>
                    <span className="subtle xs">Upcoming interviews</span>
                    <strong>{data.upcoming_interviews}</strong>
                  </div>
                  <div>
                    <span className="subtle xs">Open tasks</span>
                    <strong>{data.open_tasks}</strong>
                  </div>
                  <div>
                    <span className="subtle xs">Overdue</span>
                    <strong className={data.overdue_tasks ? 'text-danger' : undefined}>{data.overdue_tasks}</strong>
                  </div>
                </div>
              </div>
            )}
          </ChartCard>

          <ChartCard
            className="span-2"
            title="Where your interviews come from"
            subtitle="Applications per source, with how many reached an interview"
            loading={isLoading}
            table={
              data && (
                <DataTable
                  head={['Source', 'Applications', 'Interviews', 'Offers', 'Interview rate']}
                  rows={data.by_source.map((s) => [
                    s.source,
                    s.applications,
                    s.interviews,
                    s.offers,
                    percent(s.applications ? s.interviews / s.applications : null),
                  ])}
                />
              )
            }
          >
            {data && <SourceList rows={data.by_source} />}
          </ChartCard>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, note }: { label: string; value: string | null; note?: ReactNode }) {
  return (
    <div className="stat card">
      <span className="stat-label">{label}</span>
      {value === null ? <Skeleton w={70} h={28} /> : <span className="stat-value">{value}</span>}
      {note && <span className="stat-note">{note}</span>}
    </div>
  )
}

function ChartCard({
  title,
  subtitle,
  children,
  table,
  loading,
  className = '',
}: {
  title: string
  subtitle: string
  children: ReactNode
  table: ReactNode
  loading: boolean
  className?: string
}) {
  const [showTable, setShowTable] = useState(false)
  return (
    <section className={`card chart-card ${className}`}>
      <header className="chart-card-head">
        <div>
          <h2>{title}</h2>
          <p className="subtle small">{subtitle}</p>
        </div>
        <button
          className="btn btn-ghost btn-sm"
          aria-pressed={showTable}
          onClick={() => setShowTable((s) => !s)}
          data-tip={showTable ? 'Show chart' : 'Show as table'}
        >
          {showTable ? <ChartColumn /> : <Table2 />}
          <span className="sr-only">{showTable ? 'Show chart' : 'Show as table'}</span>
        </button>
      </header>
      <div className="chart-card-body">{loading ? <Skeleton h={180} /> : showTable ? table : children}</div>
    </section>
  )
}

function SourceList({ rows }: { rows: { source: string; applications: number; interviews: number; offers: number }[] }) {
  const max = Math.max(...rows.map((r) => r.applications), 1)
  return (
    <div className="source-list">
      <div className="source-row source-head subtle xs">
        <span>Source</span>
        <span>Applications</span>
        <span className="right">Interviews</span>
        <span className="right">Rate</span>
      </div>
      {rows.map((r) => {
        const rate = r.applications ? r.interviews / r.applications : 0
        return (
          <div key={r.source} className="source-row">
            <span className="truncate">{r.source}</span>
            <span className="source-bar">
              <span className="hbar-fill" style={{ width: `${(r.applications / max) * 100}%` }} />
              <span className="num small">{r.applications}</span>
            </span>
            <span className="right num">{r.interviews}</span>
            <span className="right num">
              <strong>{percent(rate)}</strong>
            </span>
          </div>
        )
      })}
    </div>
  )
}
