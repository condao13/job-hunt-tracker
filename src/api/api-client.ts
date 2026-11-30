import type { Application, ApplicationInput, ParsedJobPost } from '../types'

/**
 * What the app needs from a backend. Two implementations: the fake one (in the browser, for the
 * GitHub Pages demo and the tests) and the HTTP one (the NestJS API). Pages and hooks only know
 * this interface, so they don't care which one is running.
 */
export interface ApiClient {
  list(): Promise<Application[]>
  get(id: string): Promise<Application>
  create(input: ApplicationInput): Promise<Application>
  /** `version` is the one the change is based on; a stale one rejects with ConflictError. */
  update(id: string, changes: Partial<ApplicationInput>, version: number): Promise<Application>
  remove(id: string): Promise<void>
  /** Only the real API reads job posts (it calls an LLM). */
  parseJobPost?: (text: string) => Promise<ParsedJobPost>
  /** Only the real API has accounts. When present, the app asks to log in first. */
  auth?: {
    login(email: string, password: string): Promise<void>
    register(email: string, password: string): Promise<void>
  }
}
