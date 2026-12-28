import { CircleAlert, Link2, WandSparkles, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { api } from '../lib/api'
import { todayISO } from '../lib/format'
import { modKey } from '../lib/platform'
import { useCreateApplication } from '../lib/queries'
import type { ApplicationInput } from '../lib/types'
import { formFromApp, formToInput, type FormValues } from '../lib/form'
import ApplicationFields from './ApplicationFields'
import { Kbd } from './ui/bits'
import { Modal } from './ui/Modal'

interface Props {
  prefill: Partial<ApplicationInput> | null // null = closed
  onClose: () => void
  onCreated: (id: number) => void
}

export default function NewApplicationDialog({ prefill, onClose, onCreated }: Props) {
  return (
    <Modal open={prefill !== null} onClose={onClose} label="New application">
      {prefill !== null && <NewApplicationForm prefill={prefill} onClose={onClose} onCreated={onCreated} />}
    </Modal>
  )
}

function NewApplicationForm({ prefill, onClose, onCreated }: Props & { prefill: Partial<ApplicationInput> }) {
  const [values, setValues] = useState<FormValues>(() => ({
    ...formFromApp(prefill),
    date_applied: prefill.status === 'wishlist' ? '' : todayISO(),
  }))
  const [url, setUrl] = useState('')
  const [filling, setFilling] = useState(false)
  const [filled, setFilled] = useState<Set<keyof FormValues>>(new Set())
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const create = useCreateApplication()

  const change = (patch: Partial<FormValues>) => {
    setValues((v) => ({ ...v, ...patch }))
    // A field the user edits is no longer "autofilled".
    setFilled((f) => {
      const next = new Set(f)
      Object.keys(patch).forEach((k) => next.delete(k as keyof FormValues))
      return next
    })
  }

  async function autofill() {
    const link = url.trim()
    if (!link) return
    setFilling(true)
    setNotice(null)
    setError(null)
    try {
      const r = await api.autofill(/^https?:\/\//i.test(link) ? link : `https://${link}`)
      const patch: Partial<FormValues> = { job_link: r.job_link }
      if (r.company) patch.company = r.company
      if (r.role) patch.role = r.role
      if (r.location) patch.location = r.location
      if (r.work_mode) patch.work_mode = r.work_mode
      if (r.source) patch.source = r.source
      if (r.salary_min !== null) patch.salary_min = String(r.salary_min)
      if (r.salary_max !== null) patch.salary_max = String(r.salary_max)
      if (r.salary_currency) patch.salary_currency = r.salary_currency
      setValues((v) => ({ ...v, ...patch }))
      const got = new Set(Object.keys(patch) as (keyof FormValues)[])
      got.delete('job_link')
      setFilled(got)
      setNotice(r.warning ?? (got.size ? null : 'No details found on that page.'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Autofill failed')
    } finally {
      setFilling(false)
    }
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    setError(null)
    try {
      const created = await create.mutateAsync(formToInput(values))
      toast.success(`Added ${created.company}`, { description: created.role })
      onCreated(created.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    }
  }

  // ⌘/Ctrl + Enter saves from anywhere in the form.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        document.querySelector<HTMLFormElement>('#new-application-form')?.requestSubmit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const filledCount = filled.size

  return (
    <form id="new-application-form" className="dialog-inner" onSubmit={submit}>
      <div className="dialog-header">
        <div>
          <h2>New application</h2>
          <p>Paste a job link to fill in the details, or enter them yourself.</p>
        </div>
        <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
          <X />
        </button>
      </div>

      <div className="dialog-body">
        <div className="autofill">
          <div className="input-group grow">
            <Link2 />
            <input
              className="input"
              type="text"
              inputMode="url"
              placeholder="https://boards.greenhouse.io/company/jobs/…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  autofill()
                }
              }}
              aria-label="Job posting link"
              autoFocus
            />
          </div>
          <button type="button" className="btn" onClick={autofill} disabled={!url.trim() || filling}>
            {filling ? <span className="spinner" /> : <WandSparkles />}
            {filling ? 'Reading page…' : 'Autofill'}
          </button>
        </div>
        {filledCount > 0 && (
          <p className="autofill-done">
            <WandSparkles /> Filled {filledCount} field{filledCount === 1 ? '' : 's'} from the posting. Check them
            before saving.
          </p>
        )}
        {notice && (
          <div className="alert alert-info">
            <CircleAlert />
            <span>{notice}</span>
          </div>
        )}

        <div className="divider-label">
          <span>Details</span>
        </div>

        <ApplicationFields values={values} onChange={change} highlight={filled} showJobLink={false} />

        {error && (
          <div className="alert alert-error" role="alert">
            <CircleAlert />
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="dialog-footer">
        <span className="subtle small row kbd-hint" style={{ marginRight: 'auto', gap: 4 }}>
          <Kbd>{modKey}</Kbd>
          <Kbd>↵</Kbd> to save
        </span>
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={create.isPending}>
          {create.isPending ? 'Saving…' : 'Add application'}
        </button>
      </div>
    </form>
  )
}
