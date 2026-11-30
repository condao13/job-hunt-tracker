import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { api, ConflictError } from '../api/client'
import { getLogoutReason } from '../api/session'

type Mode = 'login' | 'register'

/** Shown instead of the app when it runs against the real API and nobody is logged in. */
export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const queryClient = useQueryClient()
  const id = useId()

  const submit = useMutation({
    mutationFn: async () => {
      // Drop anything cached for a previous user before someone else's data loads.
      queryClient.removeQueries()
      const auth = api.auth!
      await (mode === 'login' ? auth.login(email, password) : auth.register(email, password))
      // The client stored the session; the app re-renders without this page.
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit.mutate()
  }

  function switchMode() {
    setMode((current) => (current === 'login' ? 'register' : 'login'))
    submit.reset()
  }

  const expired = getLogoutReason() === 'expired'
  const errorMessage =
    submit.error instanceof ConflictError ? 'This email is already registered. Log in instead.' : submit.error?.message

  return (
    <div className="login">
      <h1>{mode === 'login' ? 'Log in' : 'Create an account'}</h1>
      {expired && mode === 'login' && <p className="status-line">Your session expired. Log in again.</p>}
      <form className="card form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor={`${id}-email`}>Email</label>
          <input
            id={`${id}-email`}
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-password`}>Password</label>
          <input
            id={`${id}-password`}
            type="password"
            // Lets password managers offer to save a new password, or fill the saved one.
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {mode === 'register' && <p className="hint">At least 8 characters.</p>}
        </div>
        {errorMessage && (
          <p className="status-line error" role="alert">
            {errorMessage}
          </p>
        )}
        <div className="actions">
          <button type="submit" className="primary" disabled={submit.isPending}>
            {submit.isPending ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
          <button type="button" className="link-button" onClick={switchMode}>
            {mode === 'login' ? 'Create an account' : 'I already have an account'}
          </button>
        </div>
      </form>
    </div>
  )
}
