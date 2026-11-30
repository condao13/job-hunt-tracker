import { useId, useState } from 'react'
import { useParseJobPost } from '../hooks/useApplications'
import type { ParsedJobPost } from '../types'

interface Props {
  /** Called with the fields the API suggested. The parent puts them in the form. */
  onParsed: (post: ParsedJobPost) => void
}

/**
 * Paste a job post, and the API's LLM endpoint suggests company, role, salary and region.
 * Nothing is saved: the fields go into the form, and the user checks them before submitting.
 */
export function JobPostImport({ onParsed }: Props) {
  const [text, setText] = useState('')
  const parse = useParseJobPost()
  const id = useId()

  return (
    <details className="card import">
      <summary>Paste a job post and fill the form with AI</summary>
      <div className="field">
        <label htmlFor={`${id}-post`}>Job post</label>
        <textarea
          id={`${id}-post`}
          rows={6}
          maxLength={20_000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Paste the whole job description here"
        />
      </div>
      <div className="actions">
        <button
          type="button"
          disabled={!text.trim() || parse.isPending}
          onClick={() => parse.mutate(text, { onSuccess: onParsed })}
        >
          {parse.isPending ? 'Reading…' : 'Fill the form'}
        </button>
      </div>
      {parse.isSuccess && <p className="status-line ok">Filled from the job post. Check every field before saving.</p>}
      {parse.isError && (
        <p className="status-line error" role="alert">
          {parse.error.message}
        </p>
      )}
    </details>
  )
}
