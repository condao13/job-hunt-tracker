/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the job-hunt-api (e.g. http://localhost:3000). Unset = fake API in the browser. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
