import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ConflictError } from '../api/client'
import type { ApplicationInput } from '../types'

/**
 * Server state lives in TanStack Query, not in useState: it caches each response under a key,
 * shares it between components, refetches when it is stale and tracks loading and error states.
 * Components never call `api` directly; they use these hooks.
 */

/** Query keys in one place. `['applications']` is a prefix of every detail key, so invalidating it refreshes all. */
export const applicationKeys = {
  all: ['applications'] as const,
  detail: (id: string) => ['applications', id] as const,
}

export function useApplications() {
  return useQuery({ queryKey: applicationKeys.all, queryFn: api.list })
}

export function useApplication(id: string) {
  return useQuery({ queryKey: applicationKeys.detail(id), queryFn: () => api.get(id) })
}

export function useCreateApplication() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ApplicationInput) => api.create(input),
    // After a write, mark the cached list as stale so every screen showing it refetches.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicationKeys.all }),
  })
}

export interface UpdateVariables {
  id: string
  changes: Partial<ApplicationInput>
  /** The version the change is based on (the one on screen). */
  version: number
}

export function useUpdateApplication() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, changes, version }: UpdateVariables) => api.update(id, changes, version),
    onSuccess: (updated) => {
      // The response already has the new data: put it in the detail cache right away...
      queryClient.setQueryData(applicationKeys.detail(updated.id), updated)
      // ...and let the list refetch.
      return queryClient.invalidateQueries({ queryKey: applicationKeys.all, exact: true })
    },
    onError: (error) => {
      // 409: our copy is old. Refresh the list (the board shows the current state). The detail
      // page is not refreshed here: it may hold unsaved edits, so it asks the user first.
      if (error instanceof ConflictError) return queryClient.invalidateQueries({ queryKey: applicationKeys.all, exact: true })
    },
  })
}

/** Reads a pasted job post with the API's LLM endpoint. Only available with the real API. */
export function useParseJobPost() {
  return useMutation({
    mutationFn: (text: string) => {
      if (!api.parseJobPost) throw new Error('Reading job posts needs the API (set VITE_API_URL).')
      return api.parseJobPost(text)
    },
  })
}

export function useDeleteApplication() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.remove(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: applicationKeys.detail(id) })
      return queryClient.invalidateQueries({ queryKey: applicationKeys.all, exact: true })
    },
  })
}
