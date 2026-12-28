// Small, dependency-free SVG charts following the dataviz rules: thin marks, 4px rounded data ends
// that are square at the baseline, hairline solid gridlines, text in text inks (never the series color),
// a hover tooltip on every mark, and a table view for each chart.

import { useState, type ReactNode } from 'react'
import { formatDate, parseDate } from '../lib/format'
import { STATUS_LABEL } from '../lib/meta'
import { STATUSES, type Status } from '../lib/types'
import { niceTicks, useWidth } from '../lib/useWidth'

interface Tip {
  x: number
  y: number
  content: ReactNode
}

function Tooltip({ tip }: { tip: Tip | null }) {
  if (!tip) return null
  return (
    <div className="chart-tip" style={{ left: tip.x, top: tip.y }} role="status">
      {tip.content}
    </div>
  )
}

/** Column with a 4px rounded top and a square base. */
function columnPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, h, w / 2)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

// ---------- Weekly column chart (one series) ----------

export function WeeklyColumns({ data }: { data: { week_start: string; count: number }[] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [tip, setTip] = useState<Tip | null>(null)
  const [hover, setHover] = useState<number | null>(null)

  const height = 220
  const pad = { top: 14, right: 64, bottom: 26, left: 30 }
  const innerW = Math.max(0, width - pad.left - pad.right)
  const innerH = height - pad.top - pad.bottom
  const max = Math.max(...data.map((d) => d.count), 1)
  const ticks = niceTicks(max, 4)
  const top = ticks[ticks.length - 1]
  const band = data.length ? innerW / data.length : 0
  const barW = Math.min(24, band * 0.62)
  const y = (v: number) => pad.top + innerH - (v / top) * innerH
  const avg = data.length ? data.reduce((s, d) => s + d.count, 0) / data.length : 0
  const labelEvery = band < 34 ? Math.ceil(34 / Math.max(band, 1)) : 1

  return (
    <div className="chart" ref={ref} onMouseLeave={() => (setTip(null), setHover(null))}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Applications sent per week">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={pad.left + innerW} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--axis)' : 'var(--grid)'} />
              <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="axis-label num">
                {t}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const cx = pad.left + band * i + band / 2
            const h = (d.count / top) * innerH
            return (
              <g key={d.week_start}>
                {d.count > 0 && (
                  <path
                    d={columnPath(cx - barW / 2, y(d.count), barW, h)}
                    fill="var(--data-1)"
                    opacity={hover === null || hover === i ? 1 : 0.45}
                  />
                )}
                {i % labelEvery === 0 && (
                  <text x={cx} y={height - 8} textAnchor="middle" className="axis-label">
                    {parseDate(d.week_start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                  </text>
                )}
                {/* Hit target: the whole band, taller than the mark */}
                <rect
                  x={pad.left + band * i}
                  y={pad.top}
                  width={band}
                  height={innerH}
                  fill="transparent"
                  onMouseMove={() => {
                    setHover(i)
                    setTip({
                      x: cx,
                      y: y(d.count) - 8,
                      content: (
                        <>
                          <span className="tip-label">Week of {formatDate(d.week_start)}</span>
                          <strong className="num">
                            {d.count} application{d.count === 1 ? '' : 's'}
                          </strong>
                        </>
                      ),
                    })
                  }}
                />
              </g>
            )
          })}

          {/* Reference line: average, named at its end */}
          {avg > 0 && (
            <g pointerEvents="none">
              <line
                x1={pad.left}
                x2={pad.left + innerW}
                y1={y(avg)}
                y2={y(avg)}
                stroke="var(--text-2)"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
              <text x={pad.left + innerW + 6} y={y(avg)} dy="0.32em" className="axis-label ref-label">
                Avg {avg.toFixed(1)}
              </text>
            </g>
          )}
        </svg>
      )}
      <Tooltip tip={tip} />
    </div>
  )
}

// ---------- Ranked horizontal bars (one hue) ----------

export interface BarRow {
  label: string
  value: number
  sub?: string // secondary text in the row label (never on the bar)
  tip?: ReactNode
}

export function HBars({ rows, max: maxProp }: { rows: BarRow[]; max?: number }) {
  const [tip, setTip] = useState<{ i: number; content: ReactNode } | null>(null)
  const max = maxProp ?? Math.max(...rows.map((r) => r.value), 1)
  return (
    <div className="hbars" onMouseLeave={() => setTip(null)}>
      {rows.map((r, i) => (
        <div
          key={r.label}
          className={`hbar-row ${tip && tip.i !== i ? 'dim' : ''}`}
          onMouseEnter={() => r.tip && setTip({ i, content: r.tip })}
          tabIndex={0}
          onFocus={() => r.tip && setTip({ i, content: r.tip })}
          onBlur={() => setTip(null)}
        >
          <div className="hbar-label">
            <span className="truncate">{r.label}</span>
            {r.sub && <span className="subtle xs">{r.sub}</span>}
          </div>
          <div className="hbar-track">
            <div className="hbar-fill" style={{ width: r.value > 0 ? `max(2px, calc((100% - 40px) * ${r.value / max}))` : 0 }} />
            <span className="hbar-value num">{r.value}</span>
          </div>
          {tip?.i === i && <div className="chart-tip hbar-tip">{tip.content}</div>}
        </div>
      ))}
    </div>
  )
}

// ---------- Tall segmented bar (one whole, ≤ 6 parts) ----------

export function SegmentedBar({ counts }: { counts: Record<Status, number> }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [tip, setTip] = useState<Tip | null>(null)
  const total = STATUSES.reduce((n, s) => n + counts[s], 0)
  const parts = STATUSES.filter((s) => counts[s] > 0)
  const gap = 2
  const usable = Math.max(0, width - gap * (parts.length - 1))
  // Lay out every block's start and width up front.
  const layout = parts.reduce<{ s: Status; x: number; w: number }[]>((acc, s) => {
    const prev = acc[acc.length - 1]
    const x = prev ? prev.x + prev.w + gap : 0
    return [...acc, { s, x, w: (counts[s] / total) * usable }]
  }, [])

  return (
    <div>
      <div className="chart" ref={ref} onMouseLeave={() => setTip(null)}>
        {width > 0 && total > 0 && (
          <svg width={width} height={28} role="img" aria-label="Applications by current status">
            {layout.map(({ s, x: x0, w }) => {
              const share = Math.round((counts[s] / total) * 100)
              const label = `${share}%`
              const fits = w > label.length * 7 + 14
              return (
                <g
                  key={s}
                  data-status={s}
                  onMouseMove={() =>
                    setTip({
                      x: x0 + w / 2,
                      y: -6,
                      content: (
                        <>
                          <span className="tip-label">{STATUS_LABEL[s]}</span>
                          <strong className="num">
                            {counts[s]} · {share}%
                          </strong>
                        </>
                      ),
                    })
                  }
                >
                  <rect x={x0} y={0} width={w} height={28} rx={4} fill="var(--c)" />
                  {fits && (
                    <text x={x0 + 8} y={14} dy="0.34em" className="seg-label num">
                      {label}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        <Tooltip tip={tip} />
      </div>
      <ul className="legend">
        {parts.map((s) => (
          <li key={s} data-status={s}>
            <span className="legend-swatch" />
            {STATUS_LABEL[s]}
            <span className="subtle num">{counts[s]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Table view (the accessible twin of every chart) ----------

export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="table data-table">
      <thead>
        <tr>
          {head.map((h, i) => (
            <th key={h} className={i > 0 ? 'right' : undefined}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={String(r[0])}>
            {r.map((c, i) => (
              <td key={i} className={i > 0 ? 'right num' : undefined}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
