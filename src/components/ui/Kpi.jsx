// Ô số liệu. meter (0–100): thanh tiến độ; goal: vạch mục tiêu; meterClass: màu thanh (đạt / chưa đạt)
export function Kpi({ label, value, sub, color, meter, goal, meterClass }) {
  return (
    <div className="kpi">
      <span>{label}</span>
      <b style={color ? { color } : undefined}>{value}</b>
      {sub ? <span className="sb">{sub}</span> : null}
      {meter != null && (
        <div className="mt">
          <i className={meterClass || ''} style={{ width: `${Math.max(0, Math.min(100, meter)).toFixed(1)}%` }} />
          {goal != null && <u style={{ left: `${goal}%` }} title={`Mục tiêu ${goal}%`} />}
        </div>
      )}
    </div>
  )
}
