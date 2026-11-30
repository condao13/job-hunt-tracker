import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api, ValidationError } from '../api/client'
import { ApplicationForm } from '../components/ApplicationForm'
import { JobPostImport } from '../components/JobPostImport'
import { localIsoDate } from '../domain/applications'
import { useCreateApplication } from '../hooks/useApplications'
import type { ApplicationInput, ParsedJobPost } from '../types'

export default function NewApplicationPage() {
  const create = useCreateApplication()
  const navigate = useNavigate()
  // Values suggested by the job post import. `key` changes on each import, which remounts the
  // form with the new values (the same trick the detail page uses after a save).
  const [prefill, setPrefill] = useState<{ key: number; input: ApplicationInput }>()

  function applyParsed(post: ParsedJobPost) {
    setPrefill((previous) => ({
      key: (previous?.key ?? 0) + 1,
      input: {
        company: post.company,
        role: post.role,
        status: 'Applied',
        appliedOn: localIsoDate(),
        salaryUsd: post.salaryUsd,
        region: post.region || 'LATAM',
        link: '',
        notes: '',
      },
    }))
  }

  return (
    <>
      <h1>New application</h1>
      {/* Only the real API can read job posts (the fake one has no LLM). */}
      {api.parseJobPost && <JobPostImport onParsed={applyParsed} />}
      {create.isError && (
        <p className="status-line error" role="alert">
          Could not save: {create.error.message}
        </p>
      )}
      <ApplicationForm
        key={prefill?.key ?? 0}
        initial={prefill?.input}
        submitLabel="Add application"
        isSubmitting={create.isPending}
        serverErrors={create.error instanceof ValidationError ? create.error.fieldErrors : undefined}
        onSubmit={(input) =>
          create.mutate(input, { onSuccess: (app) => navigate(`/applications/${app.id}`, { replace: true }) })
        }
        onCancel={() => navigate(-1)}
      />
    </>
  )
}
