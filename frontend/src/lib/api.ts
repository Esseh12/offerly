// HTTP client for the Offerly API.
//
// Auth model: a short-lived access token lives only in memory (never localStorage, so a
// script injected into the page can't read it from storage). The long-lived refresh token is an httpOnly
// cookie the browser sends to /auth/refresh. When a request gets a 401, the client
// refreshes once and retries; concurrent 401s share a single refresh.

import type {
  ApplicationDetail,
  ApplicationInput,
  ApplicationPage,
  ApplicationSummary,
  AutofillResult,
  Board,
  Contact,
  ContactInput,
  Insights,
  Interview,
  InterviewInput,
  InterviewWithApplication,
  Priority,
  Status,
  Task,
  TaskWithApplication,
  User,
  WorkMode,
} from './types'

const BASE = import.meta.env.VITE_API_URL ?? '/api'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let accessToken: string | null = null
let refreshing: Promise<boolean> | null = null
let onSessionLost: () => void = () => {}

export function setSessionLostHandler(fn: () => void) {
  onSessionLost = fn
}

export function clearAccessToken() {
  accessToken = null
}

/** Get a fresh access token from the refresh cookie. Resolves false if there's no valid session. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      if (!res.ok) {
        accessToken = null
        return false
      }
      accessToken = (await res.json()).access_token
      return true
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

// FastAPI errors: { detail: "message" } or { detail: [{ loc, msg }, ...] } for validation.
function errorMessage(body: unknown, fallback: string): string {
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d: { loc?: (string | number)[]; msg?: string }) => {
        const field = d.loc?.filter((p) => p !== 'body').join('.')
        const msg = (d.msg ?? '').replace(/^Value error, /, '')
        return field ? `${field.replace(/_/g, ' ')}: ${msg}` : msg
      })
      .join(' · ')
  }
  return fallback
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers)
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')

  let res: Response
  try {
    res = await fetch(BASE + path, { ...init, headers, credentials: 'include' })
  } catch {
    throw new ApiError(0, "Can't reach the server. Check that the API is running.")
  }

  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    if (await refreshSession()) return request<T>(path, init, false)
    onSessionLost()
  }
  if (res.status === 204) return undefined as T

  const isJson = res.headers.get('content-type')?.includes('application/json')
  const body = isJson ? await res.json().catch(() => null) : null
  if (!res.ok) {
    const fallback = res.status >= 500 ? 'Something went wrong on our side.' : `Request failed (${res.status})`
    throw new ApiError(res.status, errorMessage(body, fallback))
  }
  return body as T
}

const json = (method: string, data: unknown): RequestInit => ({ method, body: JSON.stringify(data) })

export interface ListParams {
  status?: Status[]
  q?: string
  source?: string
  work_mode?: WorkMode
  priority?: Priority
  sort?: string
  limit?: number
  offset?: number
}

function query(params: Record<string, unknown>) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v)) v.forEach((item) => qs.append(k, String(item)))
    else qs.set(k, String(v))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

export const api = {
  // Auth
  async login(email: string, password: string) {
    const res = await request<{ access_token: string }>('/auth/login', {
      method: 'POST',
      body: new URLSearchParams({ username: email, password }),
    })
    accessToken = res.access_token
  },
  register: (email: string, password: string, full_name: string | null) =>
    request<User>('/auth/register', json('POST', { email, password, full_name })),
  async logout() {
    await request<void>('/auth/logout', { method: 'POST' }).catch(() => {})
    accessToken = null
  },

  // Account
  me: () => request<User>('/users/me'),
  updateMe: (data: { full_name: string | null }) => request<User>('/users/me', json('PATCH', data)),
  changePassword: (current_password: string, new_password: string) =>
    request<void>('/users/me/password', json('POST', { current_password, new_password })),

  // Applications
  list: (params: ListParams) => request<ApplicationPage>(`/applications${query({ ...params })}`),
  board: (params: { q?: string; priority?: Priority }) => request<Board>(`/applications/board${query(params)}`),
  sources: () => request<string[]>('/applications/sources'),
  get: (id: number) => request<ApplicationDetail>(`/applications/${id}`),
  create: (data: ApplicationInput) => request<ApplicationDetail>('/applications', json('POST', data)),
  update: (id: number, data: Partial<ApplicationInput>) =>
    request<ApplicationDetail>(`/applications/${id}`, json('PATCH', data)),
  move: (id: number, status: Status, index: number) =>
    request<ApplicationSummary>(`/applications/${id}/move`, json('POST', { status, index })),
  remove: (id: number) => request<void>(`/applications/${id}`, { method: 'DELETE' }),
  async exportCsv() {
    const res = await fetch(`${BASE}/applications/export`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      credentials: 'include',
    })
    if (!res.ok) throw new ApiError(res.status, 'Export failed')
    return res.blob()
  },

  // Interviews
  interviews: (scope: 'upcoming' | 'past' | 'all') =>
    request<InterviewWithApplication[]>(`/interviews?scope=${scope}`),
  addInterview: (appId: number, data: InterviewInput) =>
    request<Interview>(`/applications/${appId}/interviews`, json('POST', data)),
  updateInterview: (id: number, data: Partial<InterviewInput>) =>
    request<Interview>(`/interviews/${id}`, json('PATCH', data)),
  deleteInterview: (id: number) => request<void>(`/interviews/${id}`, { method: 'DELETE' }),

  // Contacts
  addContact: (appId: number, data: ContactInput) =>
    request<Contact>(`/applications/${appId}/contacts`, json('POST', data)),
  updateContact: (id: number, data: Partial<ContactInput>) => request<Contact>(`/contacts/${id}`, json('PATCH', data)),
  deleteContact: (id: number) => request<void>(`/contacts/${id}`, { method: 'DELETE' }),

  // Tasks
  tasks: (scope: 'open' | 'overdue' | 'done' | 'all') => request<TaskWithApplication[]>(`/tasks?scope=${scope}`),
  addTask: (appId: number, data: { title: string; due_date: string | null }) =>
    request<Task>(`/applications/${appId}/tasks`, json('POST', data)),
  updateTask: (id: number, data: { title?: string; due_date?: string | null; done?: boolean }) =>
    request<Task>(`/tasks/${id}`, json('PATCH', data)),
  deleteTask: (id: number) => request<void>(`/tasks/${id}`, { method: 'DELETE' }),

  // Insights & tools
  insights: (weeks = 12) => request<Insights>(`/insights?weeks=${weeks}`),
  autofill: (url: string) => request<AutofillResult>('/autofill', json('POST', { url })),
}
