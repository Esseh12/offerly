import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api, type ListParams } from './api'
import type { ApplicationInput, ContactInput, InterviewInput, Priority } from './types'

export const keys = {
  board: (p: object) => ['board', p] as const,
  list: (p: object) => ['applications', p] as const,
  app: (id: number) => ['application', id] as const,
  sources: ['sources'] as const,
  insights: (weeks: number) => ['insights', weeks] as const,
  tasks: (scope: string) => ['tasks', scope] as const,
  interviews: (scope: string) => ['interviews', scope] as const,
}

/** Any change to an application can ripple into the board, lists, insights and agenda. */
export function invalidateEverything(qc: QueryClient) {
  for (const root of ['board', 'applications', 'application', 'sources', 'insights', 'tasks', 'interviews']) {
    qc.invalidateQueries({ queryKey: [root] })
  }
}

// ---------- Reads ----------

export const useBoard = (params: { q?: string; priority?: Priority }) =>
  useQuery({ queryKey: keys.board(params), queryFn: () => api.board(params), placeholderData: keepPreviousData })

export const useApplications = (params: ListParams) =>
  useQuery({ queryKey: keys.list(params), queryFn: () => api.list(params), placeholderData: keepPreviousData })

export const useApplication = (id: number | null) =>
  useQuery({ queryKey: keys.app(id ?? 0), queryFn: () => api.get(id!), enabled: id !== null })

export const useSources = () => useQuery({ queryKey: keys.sources, queryFn: api.sources, staleTime: 60_000 })

export const useInsights = (weeks = 12) =>
  useQuery({ queryKey: keys.insights(weeks), queryFn: () => api.insights(weeks), placeholderData: keepPreviousData })

export const useTasks = (scope: 'open' | 'overdue' | 'done' | 'all') =>
  useQuery({ queryKey: keys.tasks(scope), queryFn: () => api.tasks(scope) })

export const useInterviews = (scope: 'upcoming' | 'past' | 'all') =>
  useQuery({ queryKey: keys.interviews(scope), queryFn: () => api.interviews(scope) })

// ---------- Writes ----------

function useInvalidatingMutation<V, R>(fn: (vars: V) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => invalidateEverything(qc) })
}

export const useCreateApplication = () => useInvalidatingMutation((data: ApplicationInput) => api.create(data))

export const useUpdateApplication = () =>
  useInvalidatingMutation(({ id, data }: { id: number; data: Partial<ApplicationInput> }) => api.update(id, data))

export const useDeleteApplication = () => useInvalidatingMutation((id: number) => api.remove(id))

export const useAddInterview = () =>
  useInvalidatingMutation(({ appId, data }: { appId: number; data: InterviewInput }) => api.addInterview(appId, data))
export const useUpdateInterview = () =>
  useInvalidatingMutation(({ id, data }: { id: number; data: Partial<InterviewInput> }) => api.updateInterview(id, data))
export const useDeleteInterview = () => useInvalidatingMutation((id: number) => api.deleteInterview(id))

export const useAddContact = () =>
  useInvalidatingMutation(({ appId, data }: { appId: number; data: ContactInput }) => api.addContact(appId, data))
export const useDeleteContact = () => useInvalidatingMutation((id: number) => api.deleteContact(id))

export const useAddTask = () =>
  useInvalidatingMutation(({ appId, data }: { appId: number; data: { title: string; due_date: string | null } }) =>
    api.addTask(appId, data),
  )
export const useUpdateTask = () =>
  useInvalidatingMutation(({ id, data }: { id: number; data: { title?: string; due_date?: string | null; done?: boolean } }) =>
    api.updateTask(id, data),
  )
export const useDeleteTask = () => useInvalidatingMutation((id: number) => api.deleteTask(id))
