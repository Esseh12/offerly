import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CircleCheck, Flame, Inbox, MapPin, Plus, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '../components/Chrome'
import { Avatar, Empty, Skeleton } from '../components/ui/bits'
import { api } from '../lib/api'
import { formatDate, formatDay, formatMoney, formatTime, relativeTime, shortAge } from '../lib/format'
import { STATUS_HINT, STATUS_LABEL, WORK_MODE_LABEL } from '../lib/meta'
import { invalidateEverything, keys, useBoard } from '../lib/queries'
import { STATUSES, type ApplicationSummary, type Board, type Status } from '../lib/types'
import { useUI } from '../lib/ui-context'

type Columns = Record<Status, ApplicationSummary[]>

function toColumns(board: Board | undefined): Columns {
  const cols = Object.fromEntries(STATUSES.map((s) => [s, [] as ApplicationSummary[]])) as Columns
  board?.columns.forEach((c) => (cols[c.status] = c.items))
  return cols
}

function findColumn(cols: Columns, id: string | number): Status | null {
  if (typeof id === 'string' && (STATUSES as readonly string[]).includes(id)) return id as Status
  return STATUSES.find((s) => cols[s].some((a) => a.id === id)) ?? null
}

export default function BoardPage() {
  const ui = useUI()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [highOnly, setHighOnly] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 250)
    return () => clearTimeout(t)
  }, [search])

  const params = useMemo(() => ({ q: q || undefined, priority: highOnly ? ('high' as const) : undefined }), [q, highOnly])
  const board = useBoard(params)
  const [dragCols, setDragCols] = useState<Columns | null>(null) // local copy while a card is in the air
  const [activeId, setActiveId] = useState<number | null>(null)
  const columns = dragCols ?? toColumns(board.data)

  const move = useMutation({
    mutationFn: (v: { id: number; status: Status; index: number; previous?: Board }) =>
      api.move(v.id, v.status, v.index),
    onError: (err, v) => {
      if (v.previous) qc.setQueryData(keys.board(params), v.previous)
      toast.error(err instanceof Error ? err.message : 'Could not move the card')
    },
    onSettled: () => invalidateEverything(qc),
  })

  const sensors = useSensors(
    // Mouse: drag after a small move. Touch: press and hold, so swiping still scrolls the board.
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onDragStart(e: DragStartEvent) {
    setActiveId(Number(e.active.id))
    setDragCols(toColumns(board.data))
  }

  // Moving across columns while dragging, so the gap opens where the card will land.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !dragCols) return
    const from = findColumn(dragCols, active.id)
    const to = findColumn(dragCols, over.id)
    if (!from || !to || from === to) return
    setDragCols((cols) => {
      if (!cols) return cols
      const card = cols[from].find((a) => a.id === active.id)!
      const target = cols[to]
      const overIndex = target.findIndex((a) => a.id === over.id)
      const index = overIndex >= 0 ? overIndex : target.length
      return {
        ...cols,
        [from]: cols[from].filter((a) => a.id !== active.id),
        [to]: [...target.slice(0, index), { ...card, status: to }, ...target.slice(index)],
      }
    })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const cols = dragCols
    setActiveId(null)
    setDragCols(null)
    if (!cols || !over) return

    const id = Number(active.id)
    const original = toColumns(board.data)
    const originalStatus = findColumn(original, id)!
    const status = findColumn(cols, id)!
    const list = [...cols[status]]
    const from = list.findIndex((a) => a.id === id)
    const overIndex = list.findIndex((a) => a.id === over.id)
    const index = overIndex >= 0 ? overIndex : from
    if (from !== index) list.splice(index, 0, list.splice(from, 1)[0])

    const unchanged = status === originalStatus && original[status].findIndex((a) => a.id === id) === index
    if (unchanged) return

    // Put the result in the cache synchronously so the card doesn't flicker back.
    const previous = board.data
    const next: Board = { columns: STATUSES.map((s) => ({ status: s, items: s === status ? list : cols[s] })) }
    qc.setQueryData(keys.board(params), next)
    move.mutate({ id, status, index, previous })
    if (status !== originalStatus) {
      const card = list[index]
      toast.success(`${card.company} → ${STATUS_LABEL[status]}`)
    }
  }

  const active = activeId !== null ? STATUSES.flatMap((s) => columns[s]).find((a) => a.id === activeId) : null
  const total = STATUSES.reduce((n, s) => n + columns[s].length, 0)
  const inFlight = columns.applied.length + columns.interviewing.length

  return (
    <div className="page board-page">
      <PageHeader
        title="Board"
        subtitle={
          board.isLoading
            ? '\u00a0'
            : `${inFlight} in progress · ${columns.offer.length} offer${columns.offer.length === 1 ? '' : 's'} · ${total} total`
        }
      >
        <div className="input-group search-box">
          <Search />
          <input
            className="input"
            type="search"
            placeholder="Filter cards…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="segmented">
          <button aria-pressed={!highOnly} onClick={() => setHighOnly(false)}>
            All
          </button>
          <button aria-pressed={highOnly} onClick={() => setHighOnly(true)}>
            <Flame /> High priority
          </button>
        </div>
      </PageHeader>

      {board.isLoading ? (
        <div className="board">
          {STATUSES.map((s) => (
            <div key={s} className="column">
              <div className="column-head">
                <Skeleton w={90} h={14} />
              </div>
              <div className="column-body">
                {[0, 1, 2].slice(0, s === 'offer' ? 1 : 3).map((i) => (
                  <Skeleton key={i} h={92} r={10} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : total === 0 && !q && !highOnly ? (
        <div className="page-body">
          <div className="card">
            <Empty
              icon={Inbox}
              title="Your pipeline is empty"
              action={
                <button className="btn btn-primary" onClick={() => ui.openNew()}>
                  <Plus /> Add your first application
                </button>
              }
            >
              Add the roles you've applied for, or want to, and drag them across the board as things move.
            </Empty>
          </div>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            setActiveId(null)
            setDragCols(null)
          }}
        >
          <div className="board">
            {STATUSES.map((s) => (
              <Column key={s} status={s} items={columns[s]} onAdd={() => ui.openNew({ status: s })} />
            ))}
          </div>
          <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }}>
            {active ? <Card app={active} overlay /> : null}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  )
}

function Column({ status, items, onAdd }: { status: Status; items: ApplicationSummary[]; onAdd: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  return (
    <section className={`column ${isOver ? 'over' : ''}`} data-status={status} aria-label={STATUS_LABEL[status]}>
      <header className="column-head" title={STATUS_HINT[status]}>
        <span className="dot" />
        <h2>{STATUS_LABEL[status]}</h2>
        <span className="column-count">{items.length}</span>
        <button className="btn btn-ghost btn-icon btn-sm column-add" onClick={onAdd} aria-label={`Add to ${STATUS_LABEL[status]}`}>
          <Plus />
        </button>
      </header>
      <SortableContext items={items.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="column-body">
          {items.map((a) => (
            <SortableCard key={a.id} app={a} />
          ))}
          {items.length === 0 && <div className="column-empty">Drop here</div>}
        </div>
      </SortableContext>
    </section>
  )
}

function SortableCard({ app }: { app: ApplicationSummary }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: app.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? 'card-placeholder' : undefined}
      {...attributes}
      {...listeners}
    >
      <Card app={app} />
    </div>
  )
}

function Card({ app, overlay }: { app: ApplicationSummary; overlay?: boolean }) {
  const ui = useUI()
  const salary = formatMoney(app.salary_min, app.salary_max, app.salary_currency)
  // Cards are narrow: the city is enough here, the sheet shows the full location.
  const city = app.location?.split(',')[0].trim() || null
  const where = app.work_mode === 'remote' ? 'Remote' : city
  const soon = app.next_interview_at

  return (
    <article
      className={`app-card ${overlay ? 'overlay' : ''}`}
      onClick={() => !overlay && ui.openApp(app.id)}
      onKeyDown={(e) => e.key === 'Enter' && ui.openApp(app.id)}
    >
      <div className="app-card-top">
        <Avatar name={app.company} size={22} />
        <span className="truncate app-card-company">{app.company}</span>
        {app.priority === 'high' && (
          <span className="priority-flag" data-tip="High priority">
            <Flame />
          </span>
        )}
      </div>
      <p className="app-card-role">{app.role}</p>
      {(where || salary) && (
        <div className="app-card-meta">
          {where && (
            <span className="app-card-where" title={app.location ?? undefined}>
              <MapPin />
              <span className="truncate">
                {where}
                {app.work_mode && app.work_mode !== 'remote' && city ? ` · ${WORK_MODE_LABEL[app.work_mode]}` : ''}
              </span>
            </span>
          )}
          {salary && <span className="num">{salary}</span>}
        </div>
      )}
      {(soon || app.open_task_count > 0 || app.date_applied) && (
        <div className="app-card-foot">
          {soon ? (
            <span className="chip chip-accent">
              <CalendarClock /> {formatDay(soon)} · {formatTime(soon)}
            </span>
          ) : null}
          {app.open_task_count > 0 && (
            <span className="chip">
              <CircleCheck /> {app.open_task_count}
            </span>
          )}
          <span
            className="subtle xs app-card-age num"
            title={app.date_applied ? `Applied ${formatDate(app.date_applied)}` : `Saved ${relativeTime(app.created_at)}`}
          >
            {shortAge(app.date_applied ?? app.created_at.slice(0, 10))}
          </span>
        </div>
      )}
    </article>
  )
}
