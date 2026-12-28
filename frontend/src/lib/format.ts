/** Parse a plain YYYY-MM-DD date as local midnight (not UTC, which can shift the day). */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function daysFromToday(d: Date): number {
  return Math.round((startOfDay(d).getTime() - startOfDay(new Date()).getTime()) / 86_400_000)
}

export function formatDate(iso: string | null, opts: { year?: boolean } = {}): string {
  if (!iso) return '—'
  const d = iso.length === 10 ? parseDate(iso) : new Date(iso)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(opts.year || !sameYear ? { year: 'numeric' } : {}),
  })
}

/** "Today", "Tomorrow", "Yesterday", "Thu", "12 Jan". */
export function formatDay(iso: string): string {
  const d = iso.length === 10 ? parseDate(iso) : new Date(iso)
  const diff = daysFromToday(d)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  if (diff > 1 && diff < 7) return d.toLocaleDateString(undefined, { weekday: 'short' })
  return formatDate(iso)
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export function relativeTime(iso: string): string {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
  ]
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  }
  return 'just now'
}

/** Compact age of a YYYY-MM-DD date: "Today", "3d", "5w", "4mo". */
export function shortAge(iso: string): string {
  const days = -daysFromToday(parseDate(iso))
  if (days <= 0) return 'Today'
  if (days < 14) return `${days}d`
  if (days < 60) return `${Math.round(days / 7)}w`
  return `${Math.round(days / 30)}mo`
}

const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })

export function formatMoney(min: number | null, max: number | null, currency: string | null): string | null {
  if (min === null && max === null) return null
  const symbol = currency
    ? (new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0)
        .find((p) => p.type === 'currency')?.value ?? `${currency} `)
    : ''
  const f = (n: number) => `${symbol}${compact.format(n)}`
  if (min !== null && max !== null) return min === max ? f(min) : `${f(min)}–${compact.format(max)}`
  return f((min ?? max)!)
}

export function percent(x: number | null, digits = 0): string {
  return x === null ? '—' : `${(x * 100).toFixed(digits)}%`
}

export function initials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/)
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?'
}

/** Stable hue per company so each one keeps the same avatar color everywhere. */
export function hueFor(name: string): number {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h % 360
}

/** <input type="datetime-local"> value <-> ISO string with the user's timezone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromLocalInput(value: string): string {
  return new Date(value).toISOString()
}
