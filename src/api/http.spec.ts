import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, ConflictError, NetworkError, NotFoundError, UnauthorizedError, ValidationError } from './errors'
import { createHttpClient } from './http'
import { clearSession, getLogoutReason, getSession, setSession } from './session'

const BASE = 'http://api.test'

const row = {
  id: 'id-1',
  company: 'Acme',
  role: 'Engineer',
  status: 'Applied',
  appliedOn: '2026-11-20',
  salaryUsd: null,
  region: 'LATAM',
  link: '',
  notes: '',
  version: 3,
  createdAt: '2026-11-20T10:00:00.000Z',
  updatedAt: '2026-11-21T10:00:00.000Z',
}

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}

/** A fetch that answers from a list of canned responses and records every request. */
function fakeFetch(...responses: (Response | Error)[]) {
  const calls: { url: string; method: string; headers: Record<string, string>; body?: unknown }[] = []
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      method: init?.method ?? 'GET',
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    })
    const next = responses.shift()
    if (!next) throw new Error('no more responses')
    if (next instanceof Error) throw next
    return next
  })
  return { calls, fetchImpl: fetchImpl as unknown as typeof fetch }
}

const logIn = () => setSession({ accessToken: 'token-abc', email: 'ana@example.com', expiresAt: Date.now() + 60_000 })

afterEach(() => {
  clearSession()
  localStorage.clear()
})

describe('HTTP client', () => {
  it('sends the token and returns the fields the app uses', async () => {
    logIn()
    const { calls, fetchImpl } = fakeFetch(json(200, row))
    const app = await createHttpClient(`${BASE}/`, fetchImpl).get('id-1')

    expect(calls[0].url).toBe(`${BASE}/applications/id-1`) // trailing slash in the base URL is fine
    expect(calls[0].headers.authorization).toBe('Bearer token-abc')
    const { createdAt: _createdAt, ...expected } = row
    expect(app).toEqual(expected)
    expect(app).not.toHaveProperty('createdAt')
  })

  it('reads every page of the list, using X-Total-Count', async () => {
    logIn()
    const page = (n: number, from: number) => Array.from({ length: n }, (_, i) => ({ ...row, id: `id-${from + i}` }))
    const { calls, fetchImpl } = fakeFetch(
      json(200, page(100, 0), { 'x-total-count': '130' }),
      json(200, page(30, 100), { 'x-total-count': '130' }),
    )
    const list = await createHttpClient(BASE, fetchImpl).list()

    expect(list).toHaveLength(130)
    expect(calls.map((c) => c.url)).toEqual([
      `${BASE}/applications?limit=100&offset=0`,
      `${BASE}/applications?limit=100&offset=100`,
    ])
  })

  it('sends the version with an update', async () => {
    logIn()
    const { calls, fetchImpl } = fakeFetch(json(200, { ...row, status: 'Interview', version: 4 }))
    const updated = await createHttpClient(BASE, fetchImpl).update('id-1', { status: 'Interview' }, 3)

    expect(calls[0]).toMatchObject({ method: 'PATCH', body: { status: 'Interview', version: 3 } })
    expect(updated.version).toBe(4)
  })

  it('turns a 400 into field errors', async () => {
    logIn()
    const { fetchImpl } = fakeFetch(
      json(400, {
        statusCode: 400,
        message: ['company should not be empty', 'salaryUsd must not be less than 0', 'property isAdmin should not exist'],
      }),
    )
    const error = await createHttpClient(BASE, fetchImpl).create({} as never).catch((e) => e)

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.fieldErrors).toEqual({
      company: 'Company should not be empty.',
      salaryUsd: 'SalaryUsd must not be less than 0.',
    })
    expect(error.message).toBe('Property isAdmin should not exist.')
  })

  it('maps 404 and 409, keeping the current version', async () => {
    logIn()
    const { fetchImpl } = fakeFetch(
      json(404, { statusCode: 404, message: 'No application with id x' }),
      json(409, { statusCode: 409, message: 'Changed since you read it.', currentVersion: 5 }),
    )
    const client = createHttpClient(BASE, fetchImpl)

    await expect(client.get('x')).rejects.toBeInstanceOf(NotFoundError)
    const conflict = await client.update('id-1', { notes: 'x' }, 3).catch((e) => e)
    expect(conflict).toBeInstanceOf(ConflictError)
    expect(conflict.currentVersion).toBe(5)
  })

  it('logs out on a 401, and remembers that the session expired', async () => {
    logIn()
    const { fetchImpl } = fakeFetch(json(401, { statusCode: 401, message: 'Invalid or expired token' }))

    await expect(createHttpClient(BASE, fetchImpl).list()).rejects.toBeInstanceOf(UnauthorizedError)
    expect(getSession()).toBeNull()
    expect(getLogoutReason()).toBe('expired')
  })

  it('keeps the server message for other errors, with the request id', async () => {
    logIn()
    const { fetchImpl } = fakeFetch(
      json(503, { message: 'Job post parsing is unavailable right now.' }, { 'x-request-id': 'req-123' }),
    )
    const error = await createHttpClient(BASE, fetchImpl).parseJobPost!('a job').catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 503, requestId: 'req-123', message: 'Job post parsing is unavailable right now.' })
  })

  it('reports a network failure with the URL it tried', async () => {
    const { fetchImpl } = fakeFetch(new TypeError('Failed to fetch'))
    const error = await createHttpClient(BASE, fetchImpl).list().catch((e) => e)

    expect(error).toBeInstanceOf(NetworkError)
    expect(error.message).toContain(BASE)
  })

  describe('auth', () => {
    it('logs in without a token and stores the session', async () => {
      const { calls, fetchImpl } = fakeFetch(
        json(200, { accessToken: 'new-token', tokenType: 'Bearer', expiresIn: 3600, user: { id: 'u1', email: 'ana@example.com' } }),
      )
      const before = Date.now()
      await createHttpClient(BASE, fetchImpl).auth!.login('ana@example.com', 'secret password')

      expect(calls[0]).toMatchObject({ url: `${BASE}/auth/login`, method: 'POST', body: { email: 'ana@example.com', password: 'secret password' } })
      expect(calls[0].headers.authorization).toBeUndefined()
      const session = getSession()!
      expect(session).toMatchObject({ accessToken: 'new-token', email: 'ana@example.com' })
      expect(session.expiresAt).toBeGreaterThanOrEqual(before + 3600_000)
      expect(JSON.parse(localStorage.getItem('job-hunt-tracker:session')!).accessToken).toBe('new-token')
    })

    it('shows the server message for a wrong password', async () => {
      const { fetchImpl } = fakeFetch(json(401, { statusCode: 401, message: 'Wrong email or password' }))
      const error = await createHttpClient(BASE, fetchImpl).auth!.login('ana@example.com', 'nope').catch((e) => e)

      expect(error).toBeInstanceOf(UnauthorizedError)
      expect(error.message).toBe('Wrong email or password')
      expect(getSession()).toBeNull()
    })
  })
})
