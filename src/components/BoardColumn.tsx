import { Link } from 'react-router'
import { needsFollowUp, nextStatus } from '../domain/applications'
import type { Application, Status } from '../types'

interface Props {
  status: Status
  applications: readonly Application[]
  today: string
  /** Called with the card the user wants to move to its next status. The parent owns the data. */
  onAdvance: (app: Application) => void
  /** Id of the card being saved, so only its button shows progress. */
  pendingId?: string
}

/** Data goes down as props, events go up as callback props: React's version of Vue's emits. */
export function BoardColumn({ status, applications, today, onAdvance, pendingId }: Props) {
  const headingId = `col-${status}`
  return (
    <section className="column" aria-labelledby={headingId}>
      <h2 id={headingId}>
        {status} <span className="count">{applications.length}</span>
      </h2>
      <ul>
        {applications.map((app) => {
          const next = nextStatus(app.status)
          return (
            <li key={app.id} className="board-card">
              <Link to={`/applications/${app.id}`} className="company">
                {app.company}
              </Link>
              <div className="role">{app.role}</div>
              <div className="meta">
                {app.appliedOn} · {app.region}
                {needsFollowUp(app, today) && <span className="tag">Follow up</span>}
              </div>
              {next && (
                <button
                  type="button"
                  className="link-button"
                  onClick={() => onAdvance(app)}
                  disabled={pendingId === app.id}
                >
                  {pendingId === app.id ? 'Moving…' : `Move to ${next} →`}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {applications.length === 0 && <p className="empty">Nothing here.</p>}
    </section>
  )
}
