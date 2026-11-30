import { STATUSES, type Application, type ApplicationInput, type Status } from '../types'

/**
 * Business rules as plain functions: no React, no API. They are the easiest code to test
 * and the same in any framework.
 */

export type FormErrors = Partial<Record<keyof ApplicationInput, string>>

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Returns one message per invalid field; an empty object means the input is valid. */
export function validateApplication(input: ApplicationInput): FormErrors {
  const errors: FormErrors = {}
  if (!input.company.trim()) errors.company = 'Company is required.'
  if (!input.role.trim()) errors.role = 'Role is required.'
  if (!ISO_DATE.test(input.appliedOn) || Number.isNaN(Date.parse(input.appliedOn))) {
    errors.appliedOn = 'Use a valid date.'
  }
  if (input.salaryUsd !== null && (!Number.isFinite(input.salaryUsd) || input.salaryUsd < 0)) {
    errors.salaryUsd = 'Salary must be a positive number, or empty.'
  }
  if (input.link.trim() && !/^https?:\/\//i.test(input.link.trim())) {
    errors.link = 'Links start with http:// or https://.'
  }
  return errors
}

/** How many applications sit in each status, with every status present (0 when empty). */
export function countByStatus(applications: readonly Application[]): Record<Status, number> {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>
  for (const app of applications) counts[app.status] += 1
  return counts
}

/**
 * Share of sent applications (everything but Wishlist) that got at least an interview.
 * Returns a number from 0 to 1, or null when nothing was sent yet.
 */
export function interviewRate(applications: readonly Application[]): number | null {
  const sent = applications.filter((a) => a.status !== 'Wishlist')
  if (sent.length === 0) return null
  const interviews = sent.filter((a) => a.status === 'Interview' || a.status === 'Offer').length
  return interviews / sent.length
}

/** Whole days from `fromIso` to `today` (both YYYY-MM-DD), counted in UTC so time zones never shift it. */
export function daysBetween(fromIso: string, today: string): number {
  return Math.round((Date.parse(today) - Date.parse(fromIso)) / 86_400_000)
}

/** An application still waiting for an answer after a week deserves a follow-up message. */
export function needsFollowUp(app: Application, today: string): boolean {
  return app.status === 'Applied' && daysBetween(app.appliedOn, today) >= 7
}

/** The next step in the pipeline, or null at the end (Offer) or after a rejection. */
export function nextStatus(status: Status): Status | null {
  switch (status) {
    case 'Wishlist':
      return 'Applied'
    case 'Applied':
      return 'Interview'
    case 'Interview':
      return 'Offer'
    case 'Offer':
    case 'Rejected':
      return null
  }
}

/** Today as YYYY-MM-DD in the user's own time zone (toISOString would give the UTC date). */
export function localIsoDate(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
