import { useState } from 'react'
import { ConflictError } from '../api/client'
import { BoardColumn } from '../components/BoardColumn'
import { localIsoDate, nextStatus } from '../domain/applications'
import { useApplications, useUpdateApplication } from '../hooks/useApplications'
import { STATUSES, type Application } from '../types'

export default function BoardPage() {
  const { data: applications, isPending, isError, error } = useApplications()
  const update = useUpdateApplication()
  const [pendingId, setPendingId] = useState<string>()
  const today = localIsoDate()

  // Early returns for the loading and error states: the rest of the component can assume data.
  if (isPending) return <p className="status-line">Loading applications…</p>
  if (isError) return <p className="status-line error">Could not load applications: {error.message}</p>

  function advance(app: Application) {
    const next = nextStatus(app.status)
    if (!next) return
    setPendingId(app.id)
    update.mutate({ id: app.id, changes: { status: next }, version: app.version }, { onSettled: () => setPendingId(undefined) })
  }

  return (
    <>
      <h1>Board</h1>
      {update.isError && (
        <p className="status-line error" role="alert">
          {update.error instanceof ConflictError
            ? 'That card was changed somewhere else, so the board was refreshed. Check it and try again.'
            : `Could not move the card: ${update.error.message}`}
        </p>
      )}
      <div className="board">
        {STATUSES.map((status) => (
          <BoardColumn
            key={status}
            status={status}
            // Derived data: filter during render instead of keeping a second copy in state.
            applications={applications.filter((a) => a.status === status)}
            today={today}
            onAdvance={advance}
            pendingId={pendingId}
          />
        ))}
      </div>
    </>
  )
}
