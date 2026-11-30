import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fakeApi, setApiClient } from '../api/client'
import { createHttpClient } from '../api/http'
import { clearSession, setSession } from '../api/session'
import { createFakeServer } from '../test/fakeServer'
import { renderApp } from '../test/render'
import type { Application } from '../types'

/**
 * The app running against the real HTTP client (as with VITE_API_URL set), with `fetch` answered
 * by a fake server. These tests cover what only exists with the API: login, server validation,
 * conflicts, expired sessions, network failures and the job post import.
 */
const app = (overrides: Partial<Application>): Application => ({
  id: 'id-1',
  company: 'Acme',
  role: 'Engineer',
  status: 'Applied',
  appliedOn: '2026-11-20',
  salaryUsd: null,
  region: 'LATAM',
  link: '',
  notes: '',
  updatedAt: '2026-11-20T10:00:00.000Z',
  version: 1,
  ...overrides,
})

describe('with the real API', () => {
  let server: ReturnType<typeof createFakeServer>
  const logIn = () => setSession({ accessToken: 'valid-token', email: 'ana@example.com', expiresAt: Date.now() + 3600_000 })

  beforeEach(() => {
    server = createFakeServer()
    server.apps = [app({ id: 'id-1', company: 'Acme' }), app({ id: 'id-2', company: 'Globex', status: 'Interview' })]
    setApiClient(createHttpClient('http://api.test', server.fetch))
  })
  afterEach(() => {
    setApiClient(fakeApi)
    clearSession()
    localStorage.clear()
  })

  it('asks to log in first, then shows the board from the API', async () => {
    renderApp('/')

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Email'), 'ana@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong password')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password')

    await userEvent.clear(screen.getByLabelText('Password'))
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery staple')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    const interview = await screen.findByRole('region', { name: /Interview/ })
    expect(within(interview).getByText('Globex')).toBeInTheDocument()
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
  })

  it('creates an account, or says the email is taken', async () => {
    renderApp('/')
    await userEvent.click(screen.getByRole('button', { name: 'Create an account' }))
    await userEvent.type(screen.getByLabelText('Email'), 'ana@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'another long password')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already registered')

    await userEvent.clear(screen.getByLabelText('Email'))
    await userEvent.type(screen.getByLabelText('Email'), 'bruno@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('region', { name: /Applied/ })).toBeInTheDocument()
  })

  it('logs out and forgets the cached data', async () => {
    logIn()
    renderApp('/')
    await screen.findByText('Globex')

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.queryByText('Globex')).not.toBeInTheDocument()
  })

  it('shows the server’s validation errors next to the fields', async () => {
    logIn()
    renderApp('/applications/new')

    await userEvent.type(await screen.findByLabelText('Company'), 'Taken Inc')
    await userEvent.type(screen.getByLabelText('Role'), 'Engineer')
    await userEvent.click(screen.getByRole('button', { name: 'Add application' }))

    // Passed the form's own checks, rejected by the server: the message sits under Company.
    expect(await screen.findByText('Company is not allowed by the server.')).toBeInTheDocument()
    expect(screen.getByLabelText('Company')).toHaveAttribute('aria-invalid', 'true')
    expect(server.apps).toHaveLength(2)
  })

  it('saves a change with the version it was based on', async () => {
    logIn()
    renderApp('/applications/id-1')

    const notes = await screen.findByLabelText('Notes')
    await userEvent.type(notes, 'Recruiter called')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Saved.')).toBeInTheDocument()
    expect(server.apps[0]).toMatchObject({ notes: 'Recruiter called', version: 2 })
  })

  it('explains a conflict and loads the newer version on request', async () => {
    logIn()
    renderApp('/applications/id-1')
    const notes = await screen.findByLabelText('Notes')

    // Someone else saves while this page is open.
    server.apps[0] = { ...server.apps[0], notes: 'Saved elsewhere', version: 2 }

    await userEvent.type(notes, 'My edit')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText(/changed this application after you opened it/)).toBeInTheDocument()
    expect(server.apps[0].notes).toBe('Saved elsewhere') // nothing was overwritten

    await userEvent.click(screen.getByRole('button', { name: /Load the latest version/ }))
    await waitFor(() => expect(screen.getByLabelText('Notes')).toHaveValue('Saved elsewhere'))
    expect(screen.queryByText(/after you opened it/)).not.toBeInTheDocument()
  })

  it('goes back to the login screen when the session expires', async () => {
    logIn()
    renderApp('/')
    await screen.findByText('Globex')

    server.expireTokens = true
    await userEvent.click(screen.getAllByRole('button', { name: /Move to/ })[0])

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText('Your session expired. Log in again.')).toBeInTheDocument()
  })

  it('says when the API cannot be reached', async () => {
    logIn()
    server.down = true
    renderApp('/applications')
    expect(await screen.findByText(/Could not reach the API at http:\/\/api\.test/)).toBeInTheDocument()
  })

  it('fills the form from a pasted job post', async () => {
    logIn()
    renderApp('/applications/new')

    await userEvent.click(await screen.findByText(/Paste a job post/))
    await userEvent.type(screen.getByLabelText('Job post'), 'Initech is hiring a Platform Engineer...')
    await userEvent.click(screen.getByRole('button', { name: 'Fill the form' }))

    await waitFor(() => expect(screen.getByLabelText('Company')).toHaveValue('Initech'))
    expect(screen.getByLabelText('Role')).toHaveValue('Platform Engineer')
    expect(screen.getByLabelText('Salary (USD / month)')).toHaveValue(6000)
    expect(screen.getByLabelText('Region')).toHaveValue('Brazil')
    expect(server.apps).toHaveLength(2) // only filled, not saved
  })
})

describe('in demo mode (no VITE_API_URL)', () => {
  it('needs no login and has no job post import', async () => {
    renderApp('/applications/new')
    expect(await screen.findByLabelText('Company')).toBeInTheDocument()
    expect(screen.queryByText(/Paste a job post/)).not.toBeInTheDocument()
    expect(screen.getByText(/Demo · data stays in this browser/)).toBeInTheDocument()
  })
})
