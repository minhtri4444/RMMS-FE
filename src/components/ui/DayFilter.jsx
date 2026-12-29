import { useState } from 'react'
import { dayBack } from '../../utils/days'

const PRESETS = [
  ['all', 'Mọi ngày'],
  ['today', 'Hôm nay'],
  ['yesterday', 'Hôm qua'],
  ['week', '7 ngày'],
]

// Lọc theo ngày: nút chọn nhanh hoặc một ngày cụ thể. value và onChange dùng giá trị của rangeOfPick (utils/days).
export function DayFilter({ value, onChange, anyDay = false }) {
  const [typed, setTyped] = useState('')
  const pick = (key) => {
    setTyped('')
    onChange(key)
  }
  return (
    <span className="day-filter">
      <span className="seg-tabs" role="group" aria-label="Ngày">
        {PRESETS.filter(([key]) => anyDay || key !== 'all').map(([key, label]) => (
          <button key={key} type="button" className={value === key ? 'on' : ''} aria-pressed={value === key} onClick={() => pick(key)}>
            {label}
          </button>
        ))}
      </span>
      <input
        type="date"
        aria-label="Chọn một ngày"
        max={dayBack(0)}
        value={typed}
        onChange={(e) => {
          const day = e.target.value
          setTyped(day)
          if (!day) onChange(anyDay ? 'all' : 'today')
          else if (day >= '2000') onChange(day) // đang gõ năm dở (0002, 0020…) thì chưa lọc
        }}
      />
    </span>
  )
}
