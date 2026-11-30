import { STATUSES, type Status } from '../types'

interface Props {
  counts: Record<Status, number>
}

const WIDTH = 520
const ROW = 34
const LABEL = 90

/**
 * A bar chart drawn with plain SVG in JSX. In the Vue project D3 owned the DOM inside a ref;
 * here React renders every <rect> itself, so the chart updates like any other component.
 * For axes, zoom or transitions you would still bring in D3 (or use it only for the math).
 */
export function StatusChart({ counts }: Props) {
  const max = Math.max(1, ...STATUSES.map((s) => counts[s]))
  const barSpace = WIDTH - LABEL - 40
  const height = STATUSES.length * ROW

  return (
    <svg
      className="chart"
      viewBox={`0 0 ${WIDTH} ${height}`}
      role="img"
      aria-label={STATUSES.map((s) => `${s}: ${counts[s]}`).join(', ')}
    >
      {STATUSES.map((status, i) => {
        const width = (counts[status] / max) * barSpace
        const y = i * ROW
        return (
          <g key={status} transform={`translate(0, ${y})`}>
            <text x={LABEL - 8} y={ROW / 2} textAnchor="end" dominantBaseline="middle" className="chart-label">
              {status}
            </text>
            <rect x={LABEL} y={6} width={width} height={ROW - 12} rx={4} className={`bar bar-${status.toLowerCase()}`} />
            <text x={LABEL + width + 6} y={ROW / 2} dominantBaseline="middle" className="chart-value">
              {counts[status]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
