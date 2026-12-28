import {
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronDown,
  CircleAlert,
  Clock,
  Ellipsis,
  ExternalLink,
  Link2,
  Mail,
  MapPin,
  Plus,
  Trash2,
  UserRound,
  Wallet,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { formFromApp, formToInput, type FormValues } from '../lib/form'
import {
  daysFromToday,
  formatDate,
  formatDay,
  formatMoney,
  formatTime,
  fromLocalInput,
  parseDate,
  relativeTime,
  toLocalInput,
  todayISO,
} from '../lib/format'
import { INTERVIEW_KIND_LABEL, OUTCOME_LABEL, STATUS_LABEL, WORK_MODE_LABEL } from '../lib/meta'
import {
  useAddContact,
  useAddInterview,
  useAddTask,
  useApplication,
  useDeleteApplication,
  useDeleteContact,
  useDeleteInterview,
  useDeleteTask,
  useUpdateApplication,
  useUpdateInterview,
  useUpdateTask,
} from '../lib/queries'
import {
  INTERVIEW_KINDS,
  INTERVIEW_OUTCOMES,
  STATUSES,
  type ApplicationDetail,
  type InterviewKind,
  type InterviewOutcome,
  type Status,
} from '../lib/types'
import ApplicationFields from './ApplicationFields'
import { Avatar, Empty, Skeleton, StatusDot } from './ui/bits'
import { Confirm } from './ui/Confirm'
import { Menu } from './ui/Menu'
import { Modal } from './ui/Modal'

type Tab = 'overview' | 'interviews' | 'tasks' | 'contacts' | 'activity'

export default function ApplicationSheet({ id, onClose }: { id: number | null; onClose: () => void }) {
  return (
    <Modal open={id !== null} onClose={onClose} variant="sheet" label="Application details">
      {id !== null && <SheetContent key={id} id={id} onClose={onClose} />}
    </Modal>
  )
}

function SheetContent({ id, onClose }: { id: number; onClose: () => void }) {
  const { data: app, isLoading, error } = useApplication(id)
  const [tab, setTab] = useState<Tab>('overview')

  if (isLoading) return <SheetSkeleton />
  if (error || !app)
    return (
      <div className="sheet-inner">
        <div className="sheet-top">
          <span />
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
            <X />
          </button>
        </div>
        <Empty icon={CircleAlert} title="Couldn't open this application">
          {error instanceof Error ? error.message : 'It may have been deleted.'}
        </Empty>
      </div>
    )

  const openTasks = app.tasks.filter((t) => !t.done).length
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'interviews', label: 'Interviews', count: app.interviews.length },
    { id: 'tasks', label: 'Tasks', count: openTasks },
    { id: 'contacts', label: 'Contacts', count: app.contacts.length },
    { id: 'activity', label: 'Activity' },
  ]

  return (
    <div className="sheet-inner">
      <SheetHeader app={app} onClose={onClose} />
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" className="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
            {!!t.count && <span className="count">{t.count}</span>}
          </button>
        ))}
      </div>
      <div className="sheet-body">
        {tab === 'overview' && <OverviewTab key={app.updated_at} app={app} />}
        {tab === 'interviews' && <InterviewsTab app={app} />}
        {tab === 'tasks' && <TasksTab app={app} />}
        {tab === 'contacts' && <ContactsTab app={app} />}
        {tab === 'activity' && <ActivityTab app={app} />}
      </div>
    </div>
  )
}

function SheetSkeleton() {
  return (
    <div className="sheet-inner" style={{ padding: 24, gap: 14 }}>
      <div className="row" style={{ gap: 14 }}>
        <Skeleton w={44} h={44} r={12} />
        <div className="stack grow" style={{ gap: 8 }}>
          <Skeleton w="45%" h={18} />
          <Skeleton w="30%" h={13} />
        </div>
      </div>
      <Skeleton h={64} r={12} />
      <Skeleton h={220} r={12} />
    </div>
  )
}

// ---------- Header ----------

function SheetHeader({ app, onClose }: { app: ApplicationDetail; onClose: () => void }) {
  const update = useUpdateApplication()
  const remove = useDeleteApplication()
  const [confirming, setConfirming] = useState(false)

  async function setStatus(status: Status) {
    if (status === app.status) return
    try {
      await update.mutateAsync({ id: app.id, data: { status } })
      toast.success(`Moved to ${STATUS_LABEL[status]}`, { description: app.company })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update')
    }
  }

  const salary = formatMoney(app.salary_min, app.salary_max, app.salary_currency)
  const where = [app.location, app.work_mode && WORK_MODE_LABEL[app.work_mode]].filter(Boolean).join(' · ')

  return (
    <div className="sheet-header">
      <div className="sheet-top">
        <span className="subtle xs">Updated {relativeTime(app.updated_at)}</span>
        <div className="row" style={{ gap: 2 }}>
          {app.job_link && (
            <a className="btn btn-ghost btn-sm" href={app.job_link} target="_blank" rel="noreferrer">
              <ExternalLink /> Job posting
            </a>
          )}
          <Menu
            trigger={(t) => (
              <button className="btn btn-ghost btn-icon btn-sm" aria-label="More actions" {...t}>
                <Ellipsis />
              </button>
            )}
          >
            {(close) => (
              <button
                className="menu-item danger"
                onClick={() => {
                  close()
                  setConfirming(true)
                }}
              >
                <Trash2 /> Delete application
              </button>
            )}
          </Menu>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
            <X />
          </button>
        </div>
      </div>

      <div className="sheet-title">
        <Avatar name={app.company} size={44} />
        <div className="grow">
          <h2 className="truncate">{app.company}</h2>
          <p className="muted truncate">{app.role}</p>
        </div>
        <Menu
          trigger={(t) => (
            <button className="status status-button" data-status={app.status} {...t}>
              <span className="dot" />
              {STATUS_LABEL[app.status]}
              <ChevronDown />
            </button>
          )}
        >
          {(close) => (
            <>
              <div className="menu-label">Move to</div>
              {STATUSES.map((s) => (
                <button
                  key={s}
                  className="menu-item"
                  role="menuitemradio"
                  aria-checked={s === app.status}
                  onClick={() => {
                    close()
                    setStatus(s)
                  }}
                >
                  <StatusDot status={s} />
                  {STATUS_LABEL[s]}
                  {s === app.status && <Check className="check" />}
                </button>
              ))}
            </>
          )}
        </Menu>
      </div>

      <dl className="facts">
        <div>
          <dt>
            <CalendarClock /> Applied
          </dt>
          <dd>{app.date_applied ? formatDate(app.date_applied, { year: true }) : 'Not yet'}</dd>
        </div>
        <div>
          <dt>
            <MapPin /> Location
          </dt>
          <dd className="truncate">{where || '—'}</dd>
        </div>
        <div>
          <dt>
            <Wallet /> Salary
          </dt>
          <dd>{salary ?? '—'}</dd>
        </div>
        <div>
          <dt>
            <Link2 /> Source
          </dt>
          <dd className="truncate">{app.source ?? '—'}</dd>
        </div>
      </dl>

      <Confirm
        open={confirming}
        title={`Delete ${app.company}?`}
        body="This removes the application with its interviews, tasks and contacts. It can't be undone."
        busy={remove.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={async () => {
          await remove.mutateAsync(app.id)
          setConfirming(false)
          toast.success(`Deleted ${app.company}`)
          onClose()
        }}
      />
    </div>
  )
}

// ---------- Overview (edit) ----------

function OverviewTab({ app }: { app: ApplicationDetail }) {
  const initial = useMemo(() => formFromApp(app), [app])
  const [values, setValues] = useState<FormValues>(initial)
  const [error, setError] = useState<string | null>(null)
  const update = useUpdateApplication()
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)

  async function save(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      const input = formToInput(values)
      await update.mutateAsync({ id: app.id, data: { ...input, date_applied: values.date_applied || null } })
      toast.success('Changes saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    }
  }

  return (
    <form className="stack overview-form" onSubmit={save}>
      <ApplicationFields values={values} onChange={(p) => setValues((v) => ({ ...v, ...p }))} />
      {error && (
        <div className="alert alert-error" role="alert">
          <CircleAlert />
          <span>{error}</span>
        </div>
      )}
      <div className={`save-bar ${dirty ? 'visible' : ''}`} aria-hidden={!dirty}>
        <span className="small muted">You have unsaved changes</span>
        <div className="row">
          <button type="button" className="btn btn-sm" onClick={() => setValues(initial)} tabIndex={dirty ? 0 : -1}>
            Discard
          </button>
          <button className="btn btn-primary btn-sm" disabled={!dirty || update.isPending} tabIndex={dirty ? 0 : -1}>
            {update.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  )
}

// ---------- Interviews ----------

function InterviewsTab({ app }: { app: ApplicationDetail }) {
  const [adding, setAdding] = useState(app.interviews.length === 0)
  const update = useUpdateInterview()
  const remove = useDeleteInterview()
  const [now] = useState(() => Date.now())
  const upcoming = app.interviews.filter((i) => new Date(i.scheduled_at).getTime() >= now)
  const past = app.interviews.filter((i) => new Date(i.scheduled_at).getTime() < now).reverse()

  return (
    <div className="stack">
      {adding ? (
        <InterviewForm appId={app.id} onDone={() => setAdding(false)} willAdvance={app.status === 'applied'} />
      ) : (
        <button className="btn add-row" onClick={() => setAdding(true)}>
          <CalendarPlus /> Schedule an interview
        </button>
      )}

      {[
        { title: 'Upcoming', items: upcoming },
        { title: 'Past', items: past },
      ].map(
        (group) =>
          group.items.length > 0 && (
            <section key={group.title} className="stack" style={{ gap: 8 }}>
              <h3 className="section-label">{group.title}</h3>
              {group.items.map((iv) => {
                const d = new Date(iv.scheduled_at)
                return (
                  <article key={iv.id} className="item-card interview-card">
                    <div className="date-tile">
                      <span>{d.toLocaleDateString(undefined, { month: 'short' })}</span>
                      <strong>{d.getDate()}</strong>
                    </div>
                    <div className="grow">
                      <div className="row-between">
                        <strong>{INTERVIEW_KIND_LABEL[iv.kind]}</strong>
                        <select
                          className="select select-sm outcome-select"
                          data-outcome={iv.outcome}
                          value={iv.outcome}
                          aria-label="Outcome"
                          onChange={(e) =>
                            update.mutate({ id: iv.id, data: { outcome: e.target.value as InterviewOutcome } })
                          }
                        >
                          {INTERVIEW_OUTCOMES.map((o) => (
                            <option key={o} value={o}>
                              {OUTCOME_LABEL[o]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <p className="muted small row" style={{ gap: 10, flexWrap: 'wrap' }}>
                        <span className="row" style={{ gap: 4 }}>
                          <Clock size={13} /> {formatDay(iv.scheduled_at)}, {formatTime(iv.scheduled_at)}
                          {iv.duration_minutes ? ` · ${iv.duration_minutes} min` : ''}
                        </span>
                        {iv.location && (
                          <span className="row" style={{ gap: 4 }}>
                            <MapPin size={13} /> {iv.location}
                          </span>
                        )}
                        {iv.interviewers && (
                          <span className="row" style={{ gap: 4 }}>
                            <UserRound size={13} /> {iv.interviewers}
                          </span>
                        )}
                      </p>
                      {iv.notes && <p className="small item-notes">{iv.notes}</p>}
                    </div>
                    <button
                      className="btn btn-ghost btn-icon btn-sm item-delete"
                      aria-label="Delete interview"
                      onClick={() => remove.mutate(iv.id)}
                    >
                      <Trash2 />
                    </button>
                  </article>
                )
              })}
            </section>
          ),
      )}
    </div>
  )
}

function InterviewForm({ appId, onDone, willAdvance }: { appId: number; onDone: () => void; willAdvance: boolean }) {
  const add = useAddInterview()
  const [kind, setKind] = useState<InterviewKind>('recruiter_screen')
  const [when, setWhen] = useState(() => {
    const tomorrow = new Date(Date.now() + 86_400_000)
    tomorrow.setHours(10, 0, 0, 0) // default: tomorrow, 10:00
    return toLocalInput(tomorrow.toISOString())
  })
  const [duration, setDuration] = useState('45')
  const [location, setLocation] = useState('')
  const [interviewers, setInterviewers] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await add.mutateAsync({
        appId,
        data: {
          kind,
          scheduled_at: fromLocalInput(when),
          duration_minutes: duration ? Number(duration) : null,
          location: location.trim() || null,
          interviewers: interviewers.trim() || null,
          notes: notes.trim() || null,
        },
      })
      toast.success('Interview scheduled', willAdvance ? { description: 'Moved to Interviewing' } : undefined)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    }
  }

  return (
    <form className="item-card inline-form stack" onSubmit={submit}>
      <div className="field-row">
        <label className="field">
          <span>Type</span>
          <select className="select" value={kind} onChange={(e) => setKind(e.target.value as InterviewKind)}>
            {INTERVIEW_KINDS.map((k) => (
              <option key={k} value={k}>
                {INTERVIEW_KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>When</span>
          <input className="input" type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} />
        </label>
      </div>
      <div className="field-row">
        <label className="field">
          <span>Where</span>
          <input
            className="input"
            placeholder="Google Meet, office address…"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Duration</span>
          <select className="select" value={duration} onChange={(e) => setDuration(e.target.value)}>
            {['15', '30', '45', '60', '90', '120', '240'].map((m) => (
              <option key={m} value={m}>
                {Number(m) >= 60 ? `${Number(m) / 60} h` : `${m} min`}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>With</span>
        <input
          className="input"
          placeholder="Interviewer names"
          value={interviewers}
          onChange={(e) => setInterviewers(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Prep notes</span>
        <textarea className="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      {willAdvance && (
        <p className="subtle small row" style={{ gap: 6 }}>
          <ArrowRight size={13} /> This will move the application to Interviewing.
        </p>
      )}
      {error && <div className="alert alert-error">{error}</div>}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-sm" onClick={onDone}>
          Cancel
        </button>
        <button className="btn btn-primary btn-sm" disabled={add.isPending}>
          Schedule
        </button>
      </div>
    </form>
  )
}

// ---------- Tasks ----------

function TasksTab({ app }: { app: ApplicationDetail }) {
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const add = useAddTask()
  const update = useUpdateTask()
  const remove = useDeleteTask()
  const open = app.tasks.filter((t) => !t.done)
  const done = app.tasks.filter((t) => t.done)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    await add.mutateAsync({ appId: app.id, data: { title: title.trim(), due_date: due || null } })
    setTitle('')
    setDue('')
  }

  const suggestions = ['Follow up with the recruiter', 'Send thank-you note', 'Research the team', 'Prepare questions']

  return (
    <div className="stack">
      <form className="task-add" onSubmit={submit}>
        <Plus className="subtle" />
        <input
          className="grow"
          placeholder="Add a task, e.g. follow up on Friday"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="New task"
        />
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
        <button className="btn btn-sm btn-primary" disabled={!title.trim() || add.isPending}>
          Add
        </button>
      </form>
      {app.tasks.length === 0 && (
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {suggestions.map((s) => (
            <button key={s} className="chip chip-button" onClick={() => setTitle(s)}>
              <Plus /> {s}
            </button>
          ))}
        </div>
      )}
      <ul className="task-list">
        {[...open, ...done].map((t) => {
          const overdue = !t.done && t.due_date && daysFromToday(parseDate(t.due_date)) < 0
          return (
            <li key={t.id} className={`task ${t.done ? 'done' : ''}`}>
              <input
                type="checkbox"
                className="checkbox"
                checked={t.done}
                onChange={(e) => update.mutate({ id: t.id, data: { done: e.target.checked } })}
                aria-label={t.done ? `Mark "${t.title}" as not done` : `Complete "${t.title}"`}
              />
              <span className="grow task-title">{t.title}</span>
              {t.due_date && (
                <span className={`chip ${overdue ? 'chip-danger' : ''}`}>{formatDay(t.due_date)}</span>
              )}
              <button
                className="btn btn-ghost btn-icon btn-sm item-delete"
                aria-label="Delete task"
                onClick={() => remove.mutate(t.id)}
              >
                <Trash2 />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ---------- Contacts ----------

function ContactsTab({ app }: { app: ApplicationDetail }) {
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name: '', title: '', email: '', linkedin_url: '' })
  const [error, setError] = useState<string | null>(null)
  const add = useAddContact()
  const remove = useDeleteContact()

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await add.mutateAsync({
        appId: app.id,
        data: {
          name: form.name.trim(),
          title: form.title.trim() || null,
          email: form.email.trim() || null,
          linkedin_url: form.linkedin_url.trim() || null,
          notes: null,
        },
      })
      setForm({ name: '', title: '', email: '', linkedin_url: '' })
      setAdding(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    }
  }

  return (
    <div className="stack">
      {adding ? (
        <form className="item-card inline-form stack" onSubmit={submit}>
          <div className="field-row">
            <label className="field">
              <span>Name</span>
              <input
                className="input"
                required
                autoFocus
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Title</span>
              <input
                className="input"
                placeholder="Recruiter, hiring manager…"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
          </div>
          <div className="field-row">
            <label className="field">
              <span>Email</span>
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="field">
              <span>LinkedIn</span>
              <input
                className="input"
                type="url"
                placeholder="https://linkedin.com/in/…"
                value={form.linkedin_url}
                onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
              />
            </label>
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-sm" onClick={() => setAdding(false)}>
              Cancel
            </button>
            <button className="btn btn-primary btn-sm" disabled={add.isPending}>
              Add contact
            </button>
          </div>
        </form>
      ) : (
        <button className="btn add-row" onClick={() => setAdding(true)}>
          <Plus /> Add a contact
        </button>
      )}

      {app.contacts.length === 0 && !adding && (
        <p className="subtle small">Keep track of recruiters and interviewers so follow-ups are easy.</p>
      )}

      {app.contacts.map((c) => (
        <article key={c.id} className="item-card contact-card">
          <Avatar name={c.name} size={34} />
          <div className="grow">
            <strong>{c.name}</strong>
            {c.title && <p className="muted small">{c.title}</p>}
            <div className="row" style={{ gap: 12, marginTop: 4 }}>
              {c.email && (
                <a className="link small row" style={{ gap: 4 }} href={`mailto:${c.email}`}>
                  <Mail size={13} /> {c.email}
                </a>
              )}
              {c.linkedin_url && (
                <a className="link small row" style={{ gap: 4 }} href={c.linkedin_url} target="_blank" rel="noreferrer">
                  <ExternalLink size={13} /> LinkedIn
                </a>
              )}
            </div>
          </div>
          <button
            className="btn btn-ghost btn-icon btn-sm item-delete"
            aria-label={`Remove ${c.name}`}
            onClick={() => remove.mutate(c.id)}
          >
            <Trash2 />
          </button>
        </article>
      ))}
    </div>
  )
}

// ---------- Activity ----------

function ActivityTab({ app }: { app: ApplicationDetail }) {
  type Event = { at: string; key: string; node: ReactNode; status?: Status }
  const events: Event[] = [
    ...app.status_changes.map((c) => ({
      at: c.changed_at,
      key: `s${c.id}`,
      status: c.to_status,
      node: c.from_status ? (
        <>
          Moved from <strong>{STATUS_LABEL[c.from_status]}</strong> to <strong>{STATUS_LABEL[c.to_status]}</strong>
        </>
      ) : (
        <>
          Added as <strong>{STATUS_LABEL[c.to_status]}</strong>
        </>
      ),
    })),
    ...app.interviews.map((i) => ({
      at: i.scheduled_at,
      key: `i${i.id}`,
      node: (
        <>
          <strong>{INTERVIEW_KIND_LABEL[i.kind]}</strong> interview
          {i.outcome !== 'pending' && <> · {OUTCOME_LABEL[i.outcome].toLowerCase()}</>}
        </>
      ),
    })),
    ...app.tasks
      .filter((t) => t.completed_at)
      .map((t) => ({ at: t.completed_at!, key: `t${t.id}`, node: <>Completed “{t.title}”</> })),
  ].sort((a, b) => b.at.localeCompare(a.at))

  const today = todayISO()
  return (
    <ol className="timeline">
      {events.map((e) => {
        const future = e.at.slice(0, 10) > today
        return (
          <li key={e.key} className={future ? 'future' : ''}>
            <span className="timeline-dot" data-status={e.status}>
              {e.status ? <span className="dot" /> : null}
            </span>
            <div className="grow">
              <p className="small">{e.node}</p>
              <time className="subtle xs" dateTime={e.at}>
                {formatDate(e.at, { year: true })} · {future ? 'upcoming' : relativeTime(e.at)}
              </time>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
