import { useMemo } from 'react'
import { StatusChart } from '../components/StatusChart'
import { countByStatus, interviewRate } from '../domain/applications'
import { useApplications } from '../hooks/useApplications'
import { useMoney } from '../hooks/useMoney'

/** Loaded lazily (React.lazy in router.tsx): its code is a separate chunk, downloaded on first visit. */
export default function StatsPage() {
  const { data: applications, isPending, isError, error } = useApplications()
  const money = useMoney()

  // useMemo caches a calculation between renders and redoes it only when `applications` changes.
  // For six items it is not needed; it is here to show the pattern (React's version of `computed`).
  const counts = useMemo(() => countByStatus(applications ?? []), [applications])

  if (isPending) return <p className="status-line">Loading…</p>
  if (isError) return <p className="status-line error">Could not load: {error.message}</p>

  const rate = interviewRate(applications)
  const withSalary = applications.filter((a) => a.salaryUsd != null)
  const averageSalary = withSalary.length
    ? withSalary.reduce((sum, a) => sum + (a.salaryUsd ?? 0), 0) / withSalary.length
    : null

  return (
    <>
      <h1>Stats</h1>
      <div className="cards">
        <div className="card stat">
          <div className="label">Applications</div>
          <div className="value">{applications.length}</div>
        </div>
        <div className="card stat">
          <div className="label">Interview rate</div>
          <div className="value">{rate == null ? '—' : `${Math.round(rate * 100)}%`}</div>
          <div className="hint">of applications sent</div>
        </div>
        <div className="card stat">
          <div className="label">Average salary</div>
          <div className="value">{averageSalary == null ? '—' : money(averageSalary)}</div>
          <div className="hint">per month, where known</div>
        </div>
      </div>
      <div className="card">
        <h2>By status</h2>
        <StatusChart counts={counts} />
      </div>
    </>
  )
}
