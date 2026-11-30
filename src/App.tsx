import { useQueryClient } from '@tanstack/react-query'
import { Suspense } from 'react'
import { NavLink, Outlet } from 'react-router'
import { api } from './api/client'
import { clearSession, useSession } from './api/session'
import LoginPage from './pages/LoginPage'

/** The layout route: header and nav stay, the matched page renders into <Outlet />. */
export default function App() {
  const session = useSession()
  const queryClient = useQueryClient()
  // The real API has accounts; the fake one (demo) doesn't.
  const needsLogin = Boolean(api.auth) && !session

  function logOut() {
    clearSession('logout')
    queryClient.removeQueries() // nobody else should see this user's cached data
  }

  return (
    <>
      <header className="topbar">
        <span className="brand">Job Hunt Tracker</span>
        {!needsLogin && (
          <nav aria-label="Main">
            {/* NavLink adds the "active" class to the link of the current page. */}
            <NavLink to="/" end>
              Board
            </NavLink>
            <NavLink to="/applications">Applications</NavLink>
            <NavLink to="/stats">Stats</NavLink>
          </nav>
        )}
        <div className="account">
          {session ? (
            <>
              <span className="muted">{session.email}</span>
              <button type="button" className="link-button" onClick={logOut}>
                Log out
              </button>
            </>
          ) : (
            !api.auth && <span className="muted">Demo · data stays in this browser</span>
          )}
        </div>
      </header>
      <main className="container">
        {needsLogin ? (
          <LoginPage />
        ) : (
          <Suspense fallback={<p className="status-line">Loading page…</p>}>
            <Outlet />
          </Suspense>
        )}
      </main>
    </>
  )
}
