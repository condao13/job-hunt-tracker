import type { FormErrors } from '../domain/applications'
import type { ApplicationInput } from '../types'

/**
 * Every failure the UI needs to tell apart, as its own class. Pages check them with
 * `instanceof` and show the right message: a field error, "not found", "someone else changed
 * this", "log in again", "can't reach the server". Both clients (fake and HTTP) throw these.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /** X-Request-Id from the API: the id that finds this request in the server logs. */
    readonly requestId?: string,
  ) {
    super(message)
    this.name = new.target.name
  }
}

export class NotFoundError extends ApiError {
  constructor(id?: string) {
    super(id ? `No application with id ${id}` : 'Not found', 404)
  }
}

const FIELDS: readonly (keyof ApplicationInput)[] = ['company', 'role', 'status', 'appliedOn', 'salaryUsd', 'region', 'link', 'notes']

/**
 * 400 from the API. NestJS's ValidationPipe sends every problem as a sentence that starts with the
 * field name ("company should not be empty"), so each one can go next to its own input.
 */
export class ValidationError extends ApiError {
  readonly fieldErrors: FormErrors = {}
  /** Problems that don't belong to a form field. */
  readonly otherMessages: string[] = []

  constructor(messages: string[], requestId?: string) {
    super('Some fields need attention.', 400, requestId)
    for (const message of messages) {
      const field = FIELDS.find((name) => message.startsWith(`${name} `))
      const sentence = message.charAt(0).toUpperCase() + message.slice(1) + (message.endsWith('.') ? '' : '.')
      if (field && !this.fieldErrors[field]) this.fieldErrors[field] = sentence
      else if (!field) this.otherMessages.push(sentence)
    }
    if (this.otherMessages.length > 0) this.message = this.otherMessages.join(' ')
  }
}

/** 409: someone changed the application after we loaded it (optimistic concurrency). */
export class ConflictError extends ApiError {
  constructor(
    message = 'This application was changed since you opened it.',
    readonly currentVersion?: number,
  ) {
    super(message, 409)
  }
}

/** 401: not logged in, or the session expired. */
export class UnauthorizedError extends ApiError {
  constructor(message = 'Please log in again.') {
    super(message, 401)
  }
}

/** fetch itself failed: the API is down, the URL is wrong, or the browser blocked it (CORS). */
export class NetworkError extends ApiError {
  constructor(url: string) {
    super(`Could not reach the API at ${url}. Check that it is running and that CORS_ORIGIN allows this site.`)
  }
}
