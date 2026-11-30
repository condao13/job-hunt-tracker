import { useSyncExternalStore } from 'react'

/**
 * The login session (only used with the real API). Kept in localStorage so a reload doesn't log
 * the user out. Trade-off: any script running on the page can read localStorage, so an XSS bug
 * would leak the token. The safer alternative is an httpOnly cookie set by the API, which
 * JavaScript can't read at all (README).
 */
export interface Session {
  accessToken: string
  email: string
  /** Epoch milliseconds. The API's token expires then; after it, the session is useless. */
  expiresAt: number
}

const KEY = 'job-hunt-tracker:session'
type LogoutReason = 'expired' | 'logout'

let session: Session | null = load()
let lastLogoutReason: LogoutReason | null = null
const listeners = new Set<() => void>()

function load(): Session | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null
    return parsed && typeof parsed.accessToken === 'string' ? parsed : null
  } catch {
    return null
  }
}

function emit() {
  for (const listener of listeners) listener()
}

/**
 * The current session, or null when there is none or it has expired. Pure on purpose: React
 * calls it during render (useSyncExternalStore), where changing state isn't allowed.
 */
export function getSession(): Session | null {
  return session && session.expiresAt > Date.now() ? session : null
}

export function setSession(next: Session) {
  session = next
  lastLogoutReason = null
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Private mode or full storage: the session still works until the page is closed.
  }
  emit()
}

export function clearSession(reason: LogoutReason = 'logout') {
  if (!session) return
  session = null
  lastLogoutReason = reason
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
  emit()
}

/** Why the user was logged out, to explain it on the login screen ("your session expired"). */
export function getLogoutReason(): LogoutReason | null {
  if (session && session.expiresAt <= Date.now()) return 'expired'
  return lastLogoutReason
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * React hook: re-renders when the session changes, wherever the change came from (login form,
 * logout button, or the HTTP client after a 401). useSyncExternalStore is React's way to read
 * a value that lives outside React.
 */
export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, getSession)
}
