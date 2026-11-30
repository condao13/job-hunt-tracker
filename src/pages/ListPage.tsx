import { Link, useSearchParams } from 'react-router'
import { ApplicationTable } from '../components/ApplicationTable'
import { useApplications } from '../hooks/useApplications'
import { STATUSES, isStatus } from '../types'

export default function ListPage() {
  const { data: applications, isPending, isError, error } = useApplications()
  // Filters live in the URL (?status=Applied): they survive a reload and can be shared as a link.
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('status')
  const status = isStatus(statusParam) ? statusParam : ''

  function changeStatus(value: string) {
    setSearchParams((params) => {
      if (value) params.set('status', value)
      else params.delete('status')
      return params
    })
  }

  if (isPending) return <p className="status-line">Loading applications…</p>
  if (isError) return <p className="status-line error">Could not load applications: {error.message}</p>

  const visible = status ? applications.filter((a) => a.status === status) : applications

  return (
    <>
      <div className="page-head">
        <h1>Applications</h1>
        <Link to="/applications/new" className="button primary">
          + New application
        </Link>
      </div>

      <div className="card filters">
        <label>
          Status{' '}
          <select value={status} onChange={(e) => changeStatus(e.target.value)}>
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <span className="muted">
          {visible.length} of {applications.length}
        </span>
      </div>

      <div className="card">
        <ApplicationTable applications={visible} />
      </div>
    </>
  )
}
