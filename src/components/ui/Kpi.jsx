// Ô số liệu. meter (0–100): thanh tiến độ; goal: vạch mục tiêu; icon: biểu tượng Lucide tuỳ chọn.
export function Kpi({ label, value, sub, color, meter, goal, meterClass, icon: Icon }) {
  return (
    <div className="kpi">
      <div className="kpi-top">
        <span className="kpi-lbl">{label}</span>
        {Icon && (
          <span className="kpi-ic" style={color ? { color } : undefined} aria-hidden="true">
            <Icon size={15} strokeWidth={2} />
          </span>
        )}
      </div>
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
