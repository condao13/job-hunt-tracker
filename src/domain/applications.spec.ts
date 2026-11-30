import { describe, expect, it } from 'vitest'
import type { Application, ApplicationInput } from '../types'
import { countByStatus, daysBetween, interviewRate, needsFollowUp, nextStatus, validateApplication } from './applications'

const valid: ApplicationInput = {
  company: 'Acme',
  role: 'Engineer',
  status: 'Applied',
  appliedOn: '2026-11-20',
  salaryUsd: 4000,
  region: 'LATAM',
  link: '',
  notes: '',
}

function app(overrides: Partial<Application>): Application {
  return { ...valid, id: crypto.randomUUID(), updatedAt: '2026-11-20T00:00:00Z', version: 1, ...overrides }
}

describe('validateApplication', () => {
  it('accepts a complete input', () => {
    expect(validateApplication(valid)).toEqual({})
  })

  it('requires company and role, ignoring spaces', () => {
    expect(validateApplication({ ...valid, company: '  ', role: '' })).toEqual({
      company: 'Company is required.',
      role: 'Role is required.',
    })
  })

  it('rejects bad dates, negative salaries and links without http(s)', () => {
    const errors = validateApplication({ ...valid, appliedOn: '2026-13-45', salaryUsd: -1, link: 'example.com' })
    expect(Object.keys(errors).sort()).toEqual(['appliedOn', 'link', 'salaryUsd'])
  })

  it('allows an unknown salary', () => {
    expect(validateApplication({ ...valid, salaryUsd: null })).toEqual({})
  })
})

describe('countByStatus', () => {
  it('lists every status, with zero for the empty ones', () => {
    const counts = countByStatus([app({ status: 'Applied' }), app({ status: 'Applied' }), app({ status: 'Offer' })])
    expect(counts).toEqual({ Wishlist: 0, Applied: 2, Interview: 0, Offer: 1, Rejected: 0 })
  })
})

describe('interviewRate', () => {
  it('is null before anything is sent', () => {
    expect(interviewRate([app({ status: 'Wishlist' })])).toBeNull()
  })

  it('counts Interview and Offer over everything except Wishlist', () => {
    const apps = [
      app({ status: 'Wishlist' }),
      app({ status: 'Applied' }),
      app({ status: 'Interview' }),
      app({ status: 'Offer' }),
      app({ status: 'Rejected' }),
    ]
    expect(interviewRate(apps)).toBe(0.5)
  })
})

describe('follow-ups and pipeline', () => {
  it('counts whole days between two dates', () => {
    expect(daysBetween('2026-11-20', '2026-11-27')).toBe(7)
  })

  it('flags Applied cards after seven days, and only those', () => {
    expect(needsFollowUp(app({ appliedOn: '2026-11-20' }), '2026-11-27')).toBe(true)
    expect(needsFollowUp(app({ appliedOn: '2026-11-21' }), '2026-11-27')).toBe(false)
    expect(needsFollowUp(app({ appliedOn: '2026-11-01', status: 'Interview' }), '2026-11-27')).toBe(false)
  })

  it('walks the pipeline and stops at Offer and Rejected', () => {
    expect(nextStatus('Wishlist')).toBe('Applied')
    expect(nextStatus('Applied')).toBe('Interview')
    expect(nextStatus('Interview')).toBe('Offer')
    expect(nextStatus('Offer')).toBeNull()
    expect(nextStatus('Rejected')).toBeNull()
  })
})
