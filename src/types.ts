/** The pipeline, in order. `as const` keeps the literal strings so `Status` is a union, not `string`. */
export const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'] as const

export type Status = (typeof STATUSES)[number]

export interface Application {
  id: string
  company: string
  role: string
  status: Status
  /** ISO date, YYYY-MM-DD. */
  appliedOn: string
  /** Monthly pay in USD, or null when the posting does not say. */
  salaryUsd: number | null
  /** Where the role accepts people from, e.g. "LATAM" or "Brazil". */
  region: string
  link: string
  notes: string
  /** ISO timestamp of the last change, set by the API. */
  updatedAt: string
  /**
   * Goes up by 1 on every change, set by the API. An update sends the version it was based on;
   * if someone changed the application in the meantime, the API answers 409 instead of
   * overwriting their change.
   */
  version: number
}

/** What the form sends: everything the API does not set itself. */
export type ApplicationInput = Omit<Application, 'id' | 'updatedAt' | 'version'>

/** What the API suggests after reading a pasted job post (POST /applications/parse). */
export type ParsedJobPost = Pick<ApplicationInput, 'company' | 'role' | 'salaryUsd' | 'region'>

/** Type guard: narrows an unknown value (a URL param, saved JSON) to `Status`. */
export function isStatus(value: unknown): value is Status {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value)
}
