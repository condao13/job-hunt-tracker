import type { Application } from '../types'

/**
 * A tiny stand-in for job-hunt-api, as a `fetch` function: same routes, same status codes, same
 * rules that matter to the UI (login, X-Total-Count, versions and 409, validation 400).
 * Tests change `apps`, `down` or `expireTokens` to set up each situation.
 */
export function createFakeServer() {
  const TOKEN = 'valid-token'
  const server = {
    apps: [] as Application[],
    users: new Map([['ana@example.com', 'correct horse battery staple']]),
    /** Every request fails before reaching the server (API down, CORS). */
    down: false,
    /** Every authenticated request answers 401, as after the token expires. */
    expireTokens: false,
    parsed: { company: 'Initech', role: 'Platform Engineer', salaryUsd: 6000, region: 'Brazil' },
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      if (server.down) throw new TypeError('Failed to fetch')
      const url = new URL(String(input))
      const method = init?.method ?? 'GET'
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      const headers = (init?.headers ?? {}) as Record<string, string>
      return route(method, url, body, headers.authorization)
    }) as typeof fetch,
  }

  function json(status: number, data: unknown, headers: Record<string, string> = {}) {
    return new Response(status === 204 ? null : JSON.stringify(data), { status, headers })
  }

  function route(method: string, url: URL, body: any, authorization?: string): Response {
    const path = url.pathname

    if (method === 'POST' && (path === '/auth/login' || path === '/auth/register')) {
      const known = server.users.get(body.email)
      if (path === '/auth/register') {
        if (known) return json(409, { statusCode: 409, message: 'This email is already registered' })
        server.users.set(body.email, body.password)
      } else if (known !== body.password) {
        return json(401, { statusCode: 401, message: 'Wrong email or password' })
      }
      return json(200, { accessToken: TOKEN, tokenType: 'Bearer', expiresIn: 3600, user: { id: 'u1', email: body.email } })
    }

    if (server.expireTokens || authorization !== `Bearer ${TOKEN}`) {
      return json(401, { statusCode: 401, message: 'Invalid or expired token' })
    }

    if (method === 'GET' && path === '/applications') {
      const limit = Number(url.searchParams.get('limit') ?? 20)
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const sorted = [...server.apps].sort((a, b) => b.appliedOn.localeCompare(a.appliedOn))
      return json(200, sorted.slice(offset, offset + limit), { 'x-total-count': String(sorted.length) })
    }

    if (method === 'POST' && path === '/applications/parse') return json(200, server.parsed)

    if (method === 'POST' && path === '/applications') {
      const problems = [
        !body.company?.trim() && 'company should not be empty',
        body.company === 'Taken Inc' && 'company is not allowed by the server',
      ].filter(Boolean)
      if (problems.length) return json(400, { statusCode: 400, message: problems, error: 'Bad Request' })
      const app: Application = { ...body, id: `id-${server.apps.length + 1}`, version: 1, updatedAt: new Date().toISOString() }
      server.apps.push(app)
      return json(201, app)
    }

    const match = path.match(/^\/applications\/([^/]+)$/)
    const index = match ? server.apps.findIndex((a) => a.id === match[1]) : -1
    if (match && index === -1) return json(404, { statusCode: 404, message: 'Not found' })
    if (match && method === 'GET') return json(200, server.apps[index])
    if (match && method === 'PATCH') {
      const { version, ...changes } = body
      const current = server.apps[index]
      if (current.version !== version) {
        return json(409, { statusCode: 409, message: 'Changed since you read it.', currentVersion: current.version })
      }
      server.apps[index] = { ...current, ...changes, version: current.version + 1, updatedAt: new Date().toISOString() }
      return json(200, server.apps[index])
    }
    if (match && method === 'DELETE') {
      server.apps.splice(index, 1)
      return json(204, null)
    }
    return json(404, { statusCode: 404, message: `No route ${method} ${path}` })
  }

  return server
}
