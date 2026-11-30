import { Link } from 'react-router'
import { useMoney } from '../hooks/useMoney'
import type { Application } from '../types'
import { StatusBadge } from './StatusBadge'

interface Props {
  applications: readonly Application[]
}

export function ApplicationTable({ applications }: Props) {
  const money = useMoney()

  if (applications.length === 0) {
    return <p className="empty">No applications match.</p>
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Date</th>
          <th>Company</th>
          <th>Role</th>
          <th>Status</th>
          <th className="num">Salary / month</th>
          <th>Region</th>
        </tr>
      </thead>
      <tbody>
        {/* `key` tells React which row is which between renders: use a stable id, never the index. */}
        {applications.map((app) => (
          <tr key={app.id}>
            <td>{app.appliedOn}</td>
            <td>
              <Link to={`/applications/${app.id}`}>{app.company}</Link>
            </td>
            <td>{app.role}</td>
            <td>
              <StatusBadge status={app.status} />
            </td>
            <td className="num">{app.salaryUsd == null ? '—' : money(app.salaryUsd)}</td>
            <td>{app.region}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
