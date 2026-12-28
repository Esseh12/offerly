import type { FormValues } from '../lib/form'
import { CURRENCIES, PRIORITY_LABEL, STATUS_LABEL, WORK_MODE_LABEL } from '../lib/meta'
import { useSources } from '../lib/queries'
import { PRIORITIES, STATUSES, WORK_MODES, type Priority, type Status, type WorkMode } from '../lib/types'

const COMMON_SOURCES = ['LinkedIn', 'Company website', 'Referral', 'Indeed', 'Wellfound', 'Jobberman', 'Recruiter outreach']

interface Props {
  values: FormValues
  onChange: (patch: Partial<FormValues>) => void
  highlight?: Set<keyof FormValues>
  showJobLink?: boolean
  autoFocus?: boolean
}

export default function ApplicationFields({ values: v, onChange, highlight, showJobLink = true, autoFocus }: Props) {
  const sources = useSources()
  const suggestions = [...new Set([...(sources.data ?? []), ...COMMON_SOURCES])]
  const hl = (k: keyof FormValues) => (highlight?.has(k) ? 'filled' : '')

  return (
    <>
      <div className="field-row">
        <label className="field">
          <span>Company</span>
          <input
            className={`input ${hl('company')}`}
            required
            maxLength={200}
            value={v.company}
            onChange={(e) => onChange({ company: e.target.value })}
            placeholder="e.g. Northwind Labs"
            autoFocus={autoFocus}
          />
        </label>
        <label className="field">
          <span>Role</span>
          <input
            className={`input ${hl('role')}`}
            required
            maxLength={200}
            value={v.role}
            onChange={(e) => onChange({ role: e.target.value })}
            placeholder="e.g. Backend Engineer"
          />
        </label>
      </div>

      <div className="field-row">
        <label className="field">
          <span>Status</span>
          <select
            className="select"
            value={v.status}
            onChange={(e) => onChange({ status: e.target.value as Status })}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span className="field-label" id="priority-label">
            Priority
          </span>
          <div className="segmented" role="group" aria-labelledby="priority-label">
            {PRIORITIES.map((p) => (
              <button
                type="button"
                key={p}
                aria-pressed={v.priority === p}
                onClick={() => onChange({ priority: p })}
                style={{ flex: 1, justifyContent: 'center' }}
              >
                <PriorityBars priority={p} />
                {PRIORITY_LABEL[p]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="field-row">
        <label className="field">
          <span>Location</span>
          <input
            className={`input ${hl('location')}`}
            maxLength={200}
            value={v.location}
            onChange={(e) => onChange({ location: e.target.value })}
            placeholder="City, country"
          />
        </label>
        <label className="field">
          <span>Work mode</span>
          <select
            className={`select ${hl('work_mode')}`}
            value={v.work_mode}
            onChange={(e) => onChange({ work_mode: e.target.value as WorkMode | '' })}
          >
            <option value="">Not specified</option>
            {WORK_MODES.map((m) => (
              <option key={m} value={m}>
                {WORK_MODE_LABEL[m]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="field-row">
        <label className="field">
          <span>Source</span>
          <input
            className={`input ${hl('source')}`}
            list="source-options"
            maxLength={100}
            value={v.source}
            onChange={(e) => onChange({ source: e.target.value })}
            placeholder="Where you found it"
          />
          <datalist id="source-options">
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>{v.status === 'wishlist' ? 'Date applied (optional)' : 'Date applied'}</span>
          <input
            className="input"
            type="date"
            value={v.date_applied}
            onChange={(e) => onChange({ date_applied: e.target.value })}
          />
        </label>
      </div>

      <div className="field">
        <span className="field-label">Salary range</span>
        <div className="field-row-3">
          <input
            className={`input num ${hl('salary_min')}`}
            inputMode="numeric"
            aria-label="Minimum salary"
            placeholder="Min"
            value={v.salary_min}
            onChange={(e) => onChange({ salary_min: e.target.value })}
          />
          <input
            className={`input num ${hl('salary_max')}`}
            inputMode="numeric"
            aria-label="Maximum salary"
            placeholder="Max"
            value={v.salary_max}
            onChange={(e) => onChange({ salary_max: e.target.value })}
          />
          <select
            className={`select ${hl('salary_currency')}`}
            aria-label="Currency"
            value={v.salary_currency}
            onChange={(e) => onChange({ salary_currency: e.target.value })}
          >
            {[...new Set([v.salary_currency, ...CURRENCIES])].filter(Boolean).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <span className="field-hint">Yearly, before tax.</span>
      </div>

      {showJobLink && (
        <label className="field">
          <span>Job link</span>
          <input
            className="input"
            type="url"
            inputMode="url"
            value={v.job_link}
            onChange={(e) => onChange({ job_link: e.target.value })}
            placeholder="https://"
          />
        </label>
      )}

      <label className="field">
        <span>Notes</span>
        <textarea
          className="textarea"
          rows={3}
          value={v.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder="Anything worth remembering: team, stack, who referred you…"
        />
      </label>
    </>
  )
}

export function PriorityBars({ priority }: { priority: Priority }) {
  const level = { low: 1, medium: 2, high: 3 }[priority]
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className={`priority priority-${priority}`}>
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={1 + i * 4}
          y={8 - i * 3}
          width="2.5"
          height={3 + i * 3}
          rx="1"
          fill="currentColor"
          opacity={i < level ? 1 : 0.25}
        />
      ))}
    </svg>
  )
}
