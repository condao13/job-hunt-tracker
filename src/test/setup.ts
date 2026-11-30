import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { resetDatabase, setLatency } from '../api/client'

beforeEach(() => {
  setLatency(0)
  resetDatabase()
})

// Unmount whatever the test rendered, so tests never see each other's DOM.
afterEach(() => cleanup())
