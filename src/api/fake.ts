import type { Application, ApplicationInput } from '../types'
import type { ApiClient } from './api-client'
import { ApiError, ConflictError, NotFoundError } from './errors'
import { SAMPLE_APPLICATIONS } from './sample'

/**
 * A fake REST API that runs in the browser, so the app works on GitHub Pages without a server.
 * It behaves like a real one where it matters for the UI: every call is async, takes a moment,
 * returns copies (changing a returned object never changes the "database") and can fail.
 * Data is kept in localStorage.
 */

// v2: applications now carry a `version`. A new key so old saved data (without it) is not reused.
const STORAGE_KEY = 'job-hunt-tracker:v2'

let latencyMs = 250
let failNext = false

/** Tests set this to 0 so they do not wait. */
export function setLatency(ms: number) {
  latencyMs = ms
}

/** Makes the next call reject, to try the UI's error states. */
export function failNextRequest() {
  failNext = true
}

function load(): Application[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed as Application[]
    }
  } catch {
    // Storage unavailable or broken JSON: start again from the sample data.
  }
  return structuredClone(SAMPLE_APPLICATIONS)
}

let db: Application[] = load()

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Ignore: the app keeps working in memory.
  }
}

/** Replaces all data. Used by tests and by the Reset button. */
export function resetDatabase(data: Application[] = SAMPLE_APPLICATIONS) {
  db = structuredClone(data)
  save()
}

/** Waits like a network call, then runs `work` and returns a deep copy of its result. */
async function request<T>(work: () => T): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, latencyMs))
  if (failNext) {
    failNext = false
    throw new ApiError('Network error (simulated)')
  }
  return structuredClone(work())
}

function newId() {
  return crypto.randomUUID()
}

export const fakeApi: ApiClient = {
  list(): Promise<Application[]> {
    return request(() => [...db].sort((a, b) => b.appliedOn.localeCompare(a.appliedOn)))
  },

  get(id: string): Promise<Application> {
    return request(() => {
      const app = db.find((a) => a.id === id)
      if (!app) throw new NotFoundError(id)
      return app
    })
  },

  create(input: ApplicationInput): Promise<Application> {
    return request(() => {
      const app: Application = { ...input, id: newId(), updatedAt: new Date().toISOString(), version: 1 }
      db.push(app)
      save()
      return app
    })
  },

  update(id: string, changes: Partial<ApplicationInput>, version: number): Promise<Application> {
    return request(() => {
      const index = db.findIndex((a) => a.id === id)
      if (index === -1) throw new NotFoundError(id)
      // Same rule as the real API: only update the version the caller saw.
      if (db[index].version !== version) throw new ConflictError(undefined, db[index].version)
      const updated: Application = {
        ...db[index],
        ...changes,
        id,
        updatedAt: new Date().toISOString(),
        version: db[index].version + 1,
      }
      db[index] = updated
      save()
      return updated
    })
  },

  remove(id: string): Promise<void> {
    return request(() => {
      const before = db.length
      db = db.filter((a) => a.id !== id)
      if (db.length === before) throw new NotFoundError(id)
      save()
    })
  },
}
