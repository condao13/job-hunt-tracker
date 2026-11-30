import type { ApiClient } from './api-client'
import { fakeApi } from './fake'
import { createHttpClient } from './http'

/**
 * Which backend the app talks to, decided at build time:
 * - `VITE_API_URL` set (in `.env.local`, or in the build environment): the NestJS API, with login.
 * - not set: the fake API in the browser. That's how the GitHub Pages demo and the tests run.
 */
const apiUrl = import.meta.env.VITE_API_URL

// `export let` is a live binding: modules that import `api` always see the current value, so a
// test can switch clients with setApiClient() and every hook uses the new one.
export let api: ApiClient = apiUrl ? createHttpClient(apiUrl) : fakeApi

/** Tests only: run the app against another client (for example the HTTP one with a fake fetch). */
export function setApiClient(client: ApiClient) {
  api = client
}

export type { ApiClient } from './api-client'
export { ApiError, ConflictError, NetworkError, NotFoundError, UnauthorizedError, ValidationError } from './errors'
export { failNextRequest, fakeApi, resetDatabase, setLatency } from './fake'
