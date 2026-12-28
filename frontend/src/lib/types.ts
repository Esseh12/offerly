export const STATUSES = ['wishlist', 'applied', 'interviewing', 'offer', 'rejected', 'withdrawn'] as const
export type Status = (typeof STATUSES)[number]

export const PRIORITIES = ['low', 'medium', 'high'] as const
export type Priority = (typeof PRIORITIES)[number]

export const WORK_MODES = ['remote', 'hybrid', 'onsite'] as const
export type WorkMode = (typeof WORK_MODES)[number]

export const INTERVIEW_KINDS = ['recruiter_screen', 'technical', 'take_home', 'onsite', 'final', 'other'] as const
export type InterviewKind = (typeof INTERVIEW_KINDS)[number]

export const INTERVIEW_OUTCOMES = ['pending', 'passed', 'failed', 'cancelled'] as const
export type InterviewOutcome = (typeof INTERVIEW_OUTCOMES)[number]

export interface User {
  id: number
  email: string
  full_name: string | null
  created_at: string
}

export interface ApplicationRef {
  id: number
  company: string
  role: string
  status: Status
}

export interface ApplicationSummary {
  id: number
  company: string
  role: string
  location: string | null
  work_mode: WorkMode | null
  job_link: string | null
  source: string | null
  status: Status
  priority: Priority
  position: number
  salary_min: number | null
  salary_max: number | null
  salary_currency: string | null
  date_applied: string | null
  notes: string | null
  created_at: string
  updated_at: string
  next_interview_at: string | null
  open_task_count: number
  interview_count: number
}

export interface StatusChange {
  id: number
  from_status: Status | null
  to_status: Status
  changed_at: string
}

export interface Interview {
  id: number
  application_id: number
  kind: InterviewKind
  scheduled_at: string
  duration_minutes: number | null
  location: string | null
  interviewers: string | null
  notes: string | null
  outcome: InterviewOutcome
}

export interface Contact {
  id: number
  application_id: number
  name: string
  title: string | null
  email: string | null
  linkedin_url: string | null
  notes: string | null
}

export interface Task {
  id: number
  application_id: number
  title: string
  due_date: string | null
  done: boolean
  completed_at: string | null
  created_at: string
}

export interface ApplicationDetail extends ApplicationSummary {
  interviews: Interview[]
  contacts: Contact[]
  tasks: Task[]
  status_changes: StatusChange[]
}

export interface ApplicationPage {
  items: ApplicationSummary[]
  total: number
  limit: number
  offset: number
}

export interface Board {
  columns: { status: Status; items: ApplicationSummary[] }[]
}

export interface ApplicationInput {
  company: string
  role: string
  location: string | null
  work_mode: WorkMode | null
  job_link: string | null
  source: string | null
  status: Status
  priority: Priority
  salary_min: number | null
  salary_max: number | null
  salary_currency: string | null
  date_applied?: string | null
  notes: string | null
}

export interface InterviewInput {
  kind: InterviewKind
  scheduled_at: string
  duration_minutes: number | null
  location: string | null
  interviewers: string | null
  notes: string | null
  outcome?: InterviewOutcome
}

export interface ContactInput {
  name: string
  title: string | null
  email: string | null
  linkedin_url: string | null
  notes: string | null
}

export type TaskWithApplication = Task & { application: ApplicationRef }
export type InterviewWithApplication = Interview & { application: ApplicationRef }

export interface Insights {
  total_applications: number
  active: number
  offers: number
  upcoming_interviews: number
  open_tasks: number
  overdue_tasks: number
  response_rate: number | null
  interview_rate: number | null
  offer_rate: number | null
  avg_days_to_response: number | null
  funnel: { stage: string; count: number }[]
  weekly: { week_start: string; count: number }[]
  by_source: { source: string; applications: number; interviews: number; offers: number }[]
  by_status: Record<Status, number>
}

export interface AutofillResult {
  job_link: string
  company: string | null
  role: string | null
  location: string | null
  work_mode: WorkMode | null
  source: string | null
  salary_min: number | null
  salary_max: number | null
  salary_currency: string | null
  warning: string | null
}
