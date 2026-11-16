import { formatKg } from '../../../utils/format'

// Một ô nhỏ = một ngăn robot, tô theo mức đầy
export function SplitCells({ parts, cap, unit }) {
  return (
    <div className="cells" aria-hidden="true">
      {parts.map((p, i) => (
        <i key={i} style={{ '--f': `${Math.round((p.quantity / cap) * 100)}%` }} title={`${p.quantity}/${cap} ${unit} · ${formatKg(p.weightKg)}`} />
      ))}
    </div>
  )
}
