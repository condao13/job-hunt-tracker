import { Link, useNavigate, useParams } from 'react-router'
import { ConflictError, NotFoundError, ValidationError } from '../api/client'
import { ApplicationForm } from '../components/ApplicationForm'
import { StatusBadge } from '../components/StatusBadge'
import { useApplication, useDeleteApplication, useUpdateApplication } from '../hooks/useApplications'
import type { Application, ApplicationInput } from '../types'

function toInput({ id: _id, updatedAt: _updatedAt, version: _version, ...input }: Application): ApplicationInput {
  return input
}

export default function DetailPage() {
  // Route params are always strings (or undefined): /applications/:id
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data: app, isPending, isError, error, refetch } = useApplication(id)
  const update = useUpdateApplication()
  const remove = useDeleteApplication()

  if (isPending) return <p className="status-line">Loading…</p>
  if (isError) {
    if (error instanceof NotFoundError) {
      return (
        <>
          <h1>Not found</h1>
          <p>
            There is no application with this id. <Link to="/applications">Back to the list</Link>
          </p>
        </>
      )
    }
    return <p className="status-line error">Could not load: {error.message}</p>
  }

  function handleDelete() {
    // TODO: replace this browser dialog with an accessible modal.
    if (!window.confirm(`Delete the application to ${app!.company}?`)) return
    remove.mutate(app!.id, { onSuccess: () => navigate('/applications', { replace: true }) })
  }

  return (
    <>
      <Link to="/applications" className="back">
        ← Applications
      </Link>
      <div className="page-head">
        <h1>
          {app.company} <StatusBadge status={app.status} />
        </h1>
        <button type="button" className="danger" onClick={handleDelete} disabled={remove.isPending}>
          Delete
        </button>
      </div>
      <p className="muted">
        {app.role}
        {app.link && (
          <>
            {' · '}
            <a href={app.link} target="_blank" rel="noreferrer">
              Job posting
            </a>
          </>
        )}
      </p>

      {update.isSuccess && <p className="status-line ok">Saved.</p>}
      {update.error instanceof ConflictError ? (
        // 409: someone saved a newer version (another tab, another device). Saving ours would
        // overwrite it, so the user decides: load theirs (losing these edits) or copy edits first.
        <div className="status-line error" role="alert">
          <p>Someone changed this application after you opened it, so your changes were not saved.</p>
          <button
            type="button"
            onClick={() => {
              update.reset()
              void refetch()
            }}
          >
            Load the latest version (discards your edits)
          </button>
        </div>
      ) : (
        update.isError && <p className="status-line error" role="alert">Could not save: {update.error.message}</p>
      )}

      {/* A new `key` after each save (or reload) remounts the form with the current values. */}
      <ApplicationForm
        key={`${app.id}-${app.version}`}
        initial={toInput(app)}
        submitLabel="Save changes"
        isSubmitting={update.isPending}
        serverErrors={update.error instanceof ValidationError ? update.error.fieldErrors : undefined}
        onSubmit={(changes) => update.mutate({ id: app.id, changes, version: app.version })}
      />
    </>
  )
}
