import { CalendarCheck2, CircleCheckBig, Clock, MapPin } from 'lucide-react'
import { PageHeader } from '../components/Chrome'
import { Avatar, Empty, Skeleton } from '../components/ui/bits'
import { daysFromToday, formatDay, formatTime, parseDate } from '../lib/format'
import { INTERVIEW_KIND_LABEL } from '../lib/meta'
import { useInterviews, useTasks, useUpdateTask } from '../lib/queries'
import type { InterviewWithApplication, TaskWithApplication } from '../lib/types'
import { useUI } from '../lib/ui-context'

function taskBucket(t: TaskWithApplication): string {
  if (!t.due_date) return 'Someday'
  const d = daysFromToday(parseDate(t.due_date))
  if (d < 0) return 'Overdue'
  if (d === 0) return 'Today'
  if (d <= 7) return 'This week'
  return 'Later'
}
const BUCKETS = ['Overdue', 'Today', 'This week', 'Later', 'Someday']

/** Day column heading: "Today", "Tomorrow", otherwise the full weekday (the date sits underneath). */
function dayHeading(iso: string): string {
  const d = daysFromToday(new Date(iso))
  if (d === 0 || d === 1) return formatDay(iso)
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'long' })
}

/** For the sentence "Next up: X, tomorrow at 10:00": "today"/"tomorrow", "Thursday", or "Jan 12". */
function nextWhen(iso: string): string {
  const d = daysFromToday(new Date(iso))
  if (d === 0 || d === 1) return formatDay(iso).toLowerCase()
  if (d < 7) return new Date(iso).toLocaleDateString(undefined, { weekday: 'long' })
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export default function AgendaPage() {
  const interviews = useInterviews('upcoming')
  const tasks = useTasks('open')

  const byDay = new Map<string, InterviewWithApplication[]>()
  interviews.data?.forEach((iv) => {
    const day = new Date(iv.scheduled_at).toDateString()
    byDay.set(day, [...(byDay.get(day) ?? []), iv])
  })

  const grouped = new Map<string, TaskWithApplication[]>()
  tasks.data?.forEach((t) => {
    const b = taskBucket(t)
    grouped.set(b, [...(grouped.get(b) ?? []), t])
  })

  const overdue = grouped.get('Overdue')?.length ?? 0
  const next = interviews.data?.[0]

  return (
    <div className="page">
      <PageHeader
        title="Agenda"
        subtitle={
          interviews.isLoading || tasks.isLoading
            ? '\u00a0'
            : next
              ? `Next up: ${next.application.company}, ${nextWhen(next.scheduled_at)} at ${formatTime(next.scheduled_at)}`
              : overdue
                ? `${overdue} overdue task${overdue === 1 ? '' : 's'}`
                : 'Nothing urgent. Nice.'
        }
      />
      <div className="page-body agenda">
        <section className="card">
          <header className="card-header">
            <h2>Upcoming interviews</h2>
            <span className="subtle small num">{interviews.data?.length ?? ''}</span>
          </header>
          {interviews.isLoading ? (
            <div className="stack" style={{ padding: 16 }}>
              <Skeleton h={56} />
              <Skeleton h={56} />
            </div>
          ) : !interviews.data?.length ? (
            <Empty icon={CalendarCheck2} title="No interviews scheduled">
              Add one from an application's Interviews tab and it'll show up here.
            </Empty>
          ) : (
            <div className="agenda-days">
              {[...byDay.entries()].map(([day, items]) => (
                <div key={day} className="agenda-day">
                  <div className="agenda-day-label">
                    <strong>{dayHeading(items[0].scheduled_at)}</strong>
                    <span className="subtle xs">
                      {new Date(items[0].scheduled_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}
                    </span>
                  </div>
                  <div className="stack" style={{ gap: 6 }}>
                    {items.map((iv) => (
                      <InterviewRow key={iv.id} iv={iv} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <header className="card-header">
            <h2>Tasks</h2>
            <span className="subtle small num">{tasks.data?.length ?? ''}</span>
          </header>
          {tasks.isLoading ? (
            <div className="stack" style={{ padding: 16 }}>
              <Skeleton h={36} />
              <Skeleton h={36} />
              <Skeleton h={36} />
            </div>
          ) : !tasks.data?.length ? (
            <Empty icon={CircleCheckBig} title="All caught up">
              Follow-ups and prep tasks you add to applications will collect here.
            </Empty>
          ) : (
            <div className="task-groups">
              {BUCKETS.filter((b) => grouped.has(b)).map((b) => (
                <div key={b}>
                  <h3 className={`section-label ${b === 'Overdue' ? 'text-danger' : ''}`}>
                    {b} <span className="subtle num">{grouped.get(b)!.length}</span>
                  </h3>
                  <ul className="task-list">
                    {grouped.get(b)!.map((t) => (
                      <TaskRow key={t.id} t={t} overdue={b === 'Overdue'} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function InterviewRow({ iv }: { iv: InterviewWithApplication }) {
  const ui = useUI()
  return (
    <button className="agenda-item" onClick={() => ui.openApp(iv.application.id)}>
      <span className="agenda-time num">{formatTime(iv.scheduled_at)}</span>
      <Avatar name={iv.application.company} size={30} />
      <span className="grow" style={{ textAlign: 'left', minWidth: 0 }}>
        <span className="truncate" style={{ display: 'block' }}>
          <strong>{iv.application.company}</strong> <span className="muted">· {INTERVIEW_KIND_LABEL[iv.kind]}</span>
        </span>
        <span className="subtle small row" style={{ gap: 10 }}>
          <span className="truncate">{iv.application.role}</span>
          {iv.duration_minutes && (
            <span className="row nowrap" style={{ gap: 3, flexShrink: 0 }}>
              <Clock size={12} /> {iv.duration_minutes} min
            </span>
          )}
          {iv.location && (
            <span className="row truncate agenda-where" style={{ gap: 3 }}>
              <MapPin size={12} /> {iv.location}
            </span>
          )}
        </span>
      </span>
    </button>
  )
}

function TaskRow({ t, overdue }: { t: TaskWithApplication; overdue: boolean }) {
  const ui = useUI()
  const update = useUpdateTask()
  return (
    <li className="task">
      <input
        type="checkbox"
        className="checkbox"
        checked={false}
        onChange={() => update.mutate({ id: t.id, data: { done: true } })}
        aria-label={`Complete "${t.title}"`}
      />
      <span className="grow">
        <span className="task-title">{t.title}</span>
        <button className="task-app" onClick={() => ui.openApp(t.application.id)}>
          {t.application.company} · {t.application.role}
        </button>
      </span>
      {t.due_date && <span className={`chip ${overdue ? 'chip-danger' : ''}`}>{formatDay(t.due_date)}</span>}
    </li>
  )
}
