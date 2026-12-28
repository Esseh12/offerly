import type { ApplicationInput, ApplicationSummary, Priority, Status, WorkMode } from './types'

/** Every form value as the inputs see it (strings), converted to the API shape on submit. */
export interface FormValues {
  company: string
  role: string
  status: Status
  priority: Priority
  location: string
  work_mode: WorkMode | ''
  source: string
  job_link: string
  salary_min: string
  salary_max: string
  salary_currency: string
  date_applied: string
  notes: string
}

export function formFromApp(a: Partial<ApplicationSummary | ApplicationInput>): FormValues {
  const s = (v: unknown) => (v === null || v === undefined ? '' : String(v))
  return {
    company: s(a.company),
    role: s(a.role),
    status: a.status ?? 'applied',
    priority: a.priority ?? 'medium',
    location: s(a.location),
    work_mode: a.work_mode ?? '',
    source: s(a.source),
    job_link: s(a.job_link),
    salary_min: s(a.salary_min),
    salary_max: s(a.salary_max),
    salary_currency: a.salary_currency ?? 'USD',
    date_applied: s(a.date_applied),
    notes: s(a.notes),
  }
}

export function formToInput(f: FormValues): ApplicationInput {
  const text = (v: string) => (v.trim() === '' ? null : v.trim())
  const num = (v: string) => (v.trim() === '' ? null : Math.round(Number(v.replace(/[^\d.]/g, ''))))
  const hasSalary = f.salary_min.trim() !== '' || f.salary_max.trim() !== ''
  const link = text(f.job_link)
  return {
    company: f.company.trim(),
    role: f.role.trim(),
    status: f.status,
    priority: f.priority,
    location: text(f.location),
    work_mode: f.work_mode || null,
    source: text(f.source),
    job_link: link && !/^https?:\/\//i.test(link) ? `https://${link}` : link,
    salary_min: num(f.salary_min),
    salary_max: num(f.salary_max),
    salary_currency: hasSalary ? f.salary_currency : null,
    notes: text(f.notes),
    ...(f.date_applied ? { date_applied: f.date_applied } : {}),
  }
}
