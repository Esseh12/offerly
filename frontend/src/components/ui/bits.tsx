import type { LucideIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { hueFor, initials } from '../../lib/format'
import { STATUS_LABEL } from '../../lib/meta'
import type { Status } from '../../lib/types'

export function StatusPill({ status }: { status: Status }) {
  return (
    <span className="status" data-status={status}>
      <span className="dot" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  )
}

export function StatusDot({ status, ring }: { status: Status; ring?: boolean }) {
  return <span className={`dot ${ring ? 'dot-ring' : ''}`} data-status={status} aria-hidden />
}

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span className="avatar" style={{ '--h': hueFor(name), '--size': `${size}px` } as CSSProperties} aria-hidden>
      {initials(name)}
    </span>
  )
}

export function Empty({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon strokeWidth={1.75} />
      </div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

export function Skeleton({ w = '100%', h = 14, r }: { w?: number | string; h?: number; r?: number }) {
  return <div className="skeleton" style={{ width: w, height: h, borderRadius: r }} />
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>
}
