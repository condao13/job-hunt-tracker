import { describe, expect, it } from 'vitest'
import type { ApplicationInput } from '../types'
import { ConflictError, failNextRequest, fakeApi as api, NotFoundError, resetDatabase } from './client'

const input: ApplicationInput = {
  company: 'Acme',
  role: 'Engineer',
  status: 'Applied',
  appliedOn: '2026-11-27',
  salaryUsd: null,
  region: 'Brazil',
  link: '',
  notes: '',
}

describe('fake API', () => {
  it('lists the newest application first', async () => {
    const list = await api.list()
    const dates = list.map((a) => a.appliedOn)
    expect(dates).toEqual([...dates].sort().reverse())
  })

  it('creates, reads, updates and deletes', async () => {
    resetDatabase([])
    const created = await api.create(input)
    expect(created.id).toBeTruthy()
    expect(await api.get(created.id)).toEqual(created)

    expect(created.version).toBe(1)
    const updated = await api.update(created.id, { status: 'Interview' }, created.version)
    expect(updated.status).toBe('Interview')
    expect(updated.company).toBe('Acme')
    expect(updated.version).toBe(2)

    await api.remove(created.id)
    expect(await api.list()).toEqual([])
  })

  it('returns copies, so changing a result never changes the data', async () => {
    const [first] = await api.list()
    first.company = 'Changed'
    expect((await api.get(first.id)).company).not.toBe('Changed')
  })

  it('keeps data in localStorage', async () => {
    resetDatabase([])
    await api.create(input)
    const saved = JSON.parse(localStorage.getItem('job-hunt-tracker:v2') ?? '[]')
    expect(saved).toHaveLength(1)
  })

  it('rejects unknown ids with NotFoundError', async () => {
    await expect(api.get('nope')).rejects.toBeInstanceOf(NotFoundError)
    await expect(api.update('nope', {}, 1)).rejects.toBeInstanceOf(NotFoundError)
    await expect(api.remove('nope')).rejects.toBeInstanceOf(NotFoundError)
  })

  it('refuses an update based on an old version, like the real API', async () => {
    resetDatabase([])
    const created = await api.create(input)
    await api.update(created.id, { notes: 'first' }, 1)
    await expect(api.update(created.id, { notes: 'stale' }, 1)).rejects.toBeInstanceOf(ConflictError)
    expect((await api.get(created.id)).notes).toBe('first')
  })

  it('can simulate one failed request', async () => {
    failNextRequest()
    await expect(api.list()).rejects.toThrow('Network error')
    await expect(api.list()).resolves.toBeInstanceOf(Array)
  })
})
