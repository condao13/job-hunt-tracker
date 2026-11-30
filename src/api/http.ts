import type { Application, ApplicationInput, ParsedJobPost } from '../types'
import type { ApiClient } from './api-client'
import { ApiError, ConflictError, NetworkError, NotFoundError, UnauthorizedError, ValidationError } from './errors'
import { clearSession, getSession, setSession } from './session'

/** The page size used to read the whole list (the API's maximum). */
const PAGE_SIZE = 100

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  /** false for login and register: no token to send, and a 401 there means "wrong password". */
  auth?: boolean
}

/** The fields the app uses. The API sends a few more (createdAt), which are left out. */
function toApplication(row: Application): Application {
  const { id, company, role, status, appliedOn, salaryUsd, region, link, notes, updatedAt, version } = row
  return { id, company, role, status, appliedOn, salaryUsd, region, link, notes, updatedAt, version }
}

/**
 * The real client: fetch calls to the NestJS API (job-hunt-api). It adds the token, turns every
 * error status into the error class the UI expects, and reads paginated lists to the end.
 * `fetchImpl` is a parameter so tests can pass a fake fetch.
 */
export function createHttpClient(baseUrl: string, fetchImpl: typeof fetch = (...args) => fetch(...args)): ApiClient {
  const root = baseUrl.replace(/\/+$/, '')

  async function call<T>(path: string, { method = 'GET', body, auth = true }: Options = {}) {
    const headers: Record<string, string> = { accept: 'application/json' }
    if (body !== undefined) headers['content-type'] = 'application/json'
    const session = getSession()
    if (auth && session) headers.authorization = `Bearer ${session.accessToken}`

    let response: Response
    try {
      response = await fetchImpl(`${root}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      // fetch only rejects when no HTTP answer arrived: server down, DNS, offline, or CORS.
      throw new NetworkError(root)
    }

    if (response.ok) {
      const data = response.status === 204 ? undefined : await response.json()
      return { data: data as T, headers: response.headers }
    }

    const requestId = response.headers.get('x-request-id') ?? undefined
    const payload = (await response.json().catch(() => ({}))) as { message?: string | string[]; currentVersion?: number }
    const message = Array.isArray(payload.message) ? payload.message.join(' ') : payload.message

    switch (response.status) {
      case 400:
        throw new ValidationError(Array.isArray(payload.message) ? payload.message : [message ?? 'Invalid request'], requestId)
      case 401:
        if (auth) {
          // The token expired or was rejected: forget it, and the app goes back to the login screen.
          clearSession('expired')
          throw new UnauthorizedError()
        }
        throw new UnauthorizedError(message)
      case 404:
        throw new NotFoundError()
      case 409:
        throw new ConflictError(message, payload.currentVersion)
      default:
        throw new ApiError(message ?? `The API answered ${response.status}.`, response.status, requestId)
    }
  }

  async function startSession(path: string, email: string, password: string) {
    const { data } = await call<{ accessToken: string; expiresIn: number; user: { email: string } }>(path, {
      method: 'POST',
      body: { email, password },
      auth: false,
    })
    setSession({ accessToken: data.accessToken, email: data.user.email, expiresAt: Date.now() + data.expiresIn * 1000 })
  }

  return {
    /** The API pages its results (max 100); the board needs everything, so keep reading. */
    async list() {
      const all: Application[] = []
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data, headers } = await call<Application[]>(`/applications?limit=${PAGE_SIZE}&offset=${offset}`)
        all.push(...data.map(toApplication))
        const total = Number(headers.get('x-total-count') ?? all.length)
        if (data.length === 0 || all.length >= total) return all
      }
    },

    async get(id) {
      return toApplication((await call<Application>(`/applications/${encodeURIComponent(id)}`)).data)
    },

    async create(input: ApplicationInput) {
      return toApplication((await call<Application>('/applications', { method: 'POST', body: input })).data)
    },

    async update(id, changes, version) {
      const path = `/applications/${encodeURIComponent(id)}`
      return toApplication((await call<Application>(path, { method: 'PATCH', body: { ...changes, version } })).data)
    },

    async remove(id) {
      await call<void>(`/applications/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },

    async parseJobPost(text: string) {
      return (await call<ParsedJobPost>('/applications/parse', { method: 'POST', body: { text } })).data
    },

    auth: {
      login: (email, password) => startSession('/auth/login', email, password),
      register: (email, password) => startSession('/auth/register', email, password),
    },
  }
}
