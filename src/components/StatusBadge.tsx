import type { Status } from '../types'

interface Props {
  status: Status
}

/** The smallest kind of component: props in, JSX out, no state. */
export function StatusBadge({ status }: Props) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>
}
