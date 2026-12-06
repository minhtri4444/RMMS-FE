import { memo } from 'react'

const KIND_FILL = { PHARMACY: 'var(--r-med)', STORAGE: 'var(--r-sup)', SPECIMEN: 'var(--r-spec)', WASTE_STATION: 'var(--r-waste)' }
const PHASE_COLOR = { self: 'var(--warn)', human: 'var(--accent)', decide: 'var(--crit)' }
const PHASE_TEXT = { self: 'tự xử lý', human: 'giao tay', decide: 'chờ Operator' }
const halo = { paintOrder: 'stroke', stroke: 'var(--surface)', strokeWidth: 3 }
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

const LABELED = ['CHARGER', 'CLEAN_STATION', 'WASTE_POINT', 'CORRIDOR']

// Phần tĩnh của tầng: ảnh nền, hành lang, phòng, điểm dừng. Chỉ vẽ lại khi đổi tầng hoặc bản đồ.
const Rooms = memo(function Rooms({ map, labels }) {
  const { floor, locations, corridorY } = map
  return (
    <>
      <rect x="0" y="0" width="1000" height="440" fill="var(--surface)" />
      {map.background && <image href={map.background} x="0" y="0" width="1000" height="440" preserveAspectRatio="xMidYMid slice" opacity=".35" />}
      <rect x="16" y="200" width="968" height="40" rx="4" fill="var(--bg)" stroke="var(--line)" />
      <text x="500" y="224" textAnchor="middle" fontSize="11" fill="var(--muted)" letterSpacing="3">
        HÀNH LANG {floor.code}
      </text>
      {locations.filter((l) => l.room).map((l) => {
        const kf = KIND_FILL[l.kind]
        const { x, y, w, h } = l.room
        const ty = y < 200 ? y + 22 : y + h - 28
        return (
          <g key={l.code}>
            <rect x={x} y={y} width={w} height={h} rx="6" fill={kf ? `color-mix(in srgb, ${kf} 13%, var(--surface))` : 'var(--surface-2)'} stroke={kf || 'var(--line)'} strokeWidth={kf ? 1.5 : 1} />
            <rect x={l.x - 16} y={y < 200 ? 186 : 240} width="32" height="14" fill="var(--bg)" />
            <text x={x + 10} y={ty} fontSize={l.name.length > 17 ? 11.5 : 13} fontWeight="600" fill="var(--fg)">
              {l.name}
            </text>
            <text x={x + 10} y={ty + 15} fontSize="10" fill="var(--muted)" fontFamily="var(--font-mono)">
              {l.code}
            </text>
          </g>
        )
      })}
      {locations.filter((l) => !l.room && l.x != null).map((l) => {
        const edge = l.x > 930
        const label = labels && LABELED.includes(l.kind) && (
          <text x={edge ? l.x - 10 : l.x + 8} y={l.y - 8} textAnchor={edge ? 'end' : undefined} fontSize="9" fill="var(--muted)" fontFamily="var(--font-mono)">
            {l.code.replace(floor.code + '-', '')}
          </text>
        )
        if (l.kind === 'CHARGER' || l.kind === 'CLEAN_STATION')
          return (
            <g key={l.code}>
              <rect x={l.x - 9} y={l.y - 9} width="18" height="18" rx="3" transform={`rotate(45 ${l.x} ${l.y})`} fill="none" stroke="var(--ok)" strokeWidth="1.5" />
              {label}
            </g>
          )
        if (l.kind === 'WASTE_POINT')
          return (
            <g key={l.code}>
              <circle cx={l.x} cy={l.y} r="5" fill="var(--r-waste)" opacity=".75" />
              {label}
            </g>
          )
        if (l.kind === 'CORRIDOR')
          return (
            <g key={l.code}>
              <line x1={l.x} y1={corridorY - 12} x2={l.x} y2={corridorY + 12} stroke="var(--r-clean)" strokeWidth="2" opacity=".6" />
              {label}
            </g>
          )
        return (
          <g key={l.code}>
            <rect x={l.x - 7} y={l.y - 7} width="14" height="14" rx="3" fill={KIND_FILL[l.kind] || 'var(--muted)'} opacity=".9" stroke="var(--surface)" strokeWidth="2" />
            <text x={l.x + 11} y={l.y + 4} fontSize="10.5" fontWeight="600" fill="var(--fg)" style={halo}>
              {l.name}
            </text>
          </g>
        )
      })}
    </>
  )
})

function RobotRoute({ robot }) {
  const { route, color } = robot
  const col = route.stuck ? 'var(--crit)' : color
  return (
    <g>
      <polyline points={route.points.map((p) => p.join(',')).join(' ')} fill="none" stroke={col} strokeWidth="2" strokeDasharray={route.stuck ? '2 6' : '5 5'} strokeLinecap="round" opacity=".6" />
      {route.stops.map((s) => (
        <g key={s.n}>
          <circle cx={s.x} cy={s.y} r="8" fill="var(--surface)" stroke={col} strokeWidth="1.5" />
          <text x={s.x} y={s.y + 3.5} textAnchor="middle" fontSize="9" fontWeight="700" fill={col}>
            {s.n}
          </text>
        </g>
      ))}
    </g>
  )
}

function RobotMarker({ robot: r, selected, onSelect }) {
  const off = !r.isConnected
  const sus = !off && r.displayState === 'suspended'
  const inc = r.incident
  const pc = inc ? PHASE_COLOR[inc.phase] || PHASE_COLOR.decide : null
  const label = inc ? `${inc.id} · ${PHASE_TEXT[inc.phase] || PHASE_TEXT.decide}` : ''
  const w = label.length * 5.3 + 14
  return (
    <g
      className="robot-g"
      transform={`translate(${r.x} ${r.y})`}
      onClick={() => onSelect?.(r.id)}
      role="button"
      tabIndex={0}
      aria-label={`${r.id}, ${r.stateLabel}`}
      onKeyDown={(e) => e.key === 'Enter' && onSelect?.(r.id)}
    >
      {selected && <circle r="18" fill={r.color} opacity=".18" />}
      {inc ? (
        <>
          <circle r="21" fill={pc} opacity=".13" />
          <circle r="17" fill="none" stroke={pc} strokeWidth="2.5" strokeDasharray={inc.phase === 'self' ? '4 3' : inc.phase === 'human' ? '1 5' : undefined} strokeLinecap="round" />
        </>
      ) : off ? (
        <circle r="16" fill="none" stroke="var(--crit)" strokeWidth="2" strokeDasharray="3 3" />
      ) : r.await ? (
        <circle r="16" fill="none" stroke="var(--warn)" strokeWidth="2.5" strokeDasharray="6 3" />
      ) : r.lowBattery ? (
        <circle r="15" fill="none" stroke="var(--warn)" strokeWidth="2" />
      ) : null}
      <circle r="11" fill={off ? 'var(--surface-2)' : sus ? 'var(--pause)' : r.color} stroke="var(--surface)" strokeWidth="2.5" />
      {sus ? (
        <>
          <rect x="-3.5" y="-4.5" width="2.6" height="9" rx=".8" fill="#fff" />
          <rect x="0.9" y="-4.5" width="2.6" height="9" rx=".8" fill="#fff" />
        </>
      ) : off ? (
        <path d="M-3.5,-3.5L3.5,3.5M3.5,-3.5L-3.5,3.5" stroke="var(--crit)" strokeWidth="2" strokeLinecap="round" />
      ) : inc ? (
        <text y="4.6" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">!</text>
      ) : r.displayState === 'charging' ? (
        <path d="M1.6,-6.6L-4,1.2H-0.4L-1.6,6.6L4,-1.2H0.4Z" fill="#fff" />
      ) : r.displayState === 'maintenance' ? (
        <text y="3.8" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">M</text>
      ) : null}
      <text y="27" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--fg)" style={halo}>
        {r.id}
      </text>
      {r.await ? (
        <text y="38" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--warn)" style={halo}>
          chờ lấy hàng {mmss(r.await.secondsLeft)}
        </text>
      ) : r.waitingForPort ? (
        <text y="38" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--warn)" style={halo}>
          chờ cổng sạc
        </text>
      ) : null}
      {inc && (
        <g transform="translate(0 -30)">
          <rect x={-w / 2} y="-8" width={w} height="16" rx="8" fill={pc} />
          <text y="3.6" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">
            {label}
          </text>
        </g>
      )}
    </g>
  )
}

// Toạ độ chỗ bấm trong hệ toạ độ của SVG (viewBox), như svg.createSVGPoint() của engine
function svgPoint(e) {
  const svg = e.currentTarget
  const p = svg.createSVGPoint()
  p.x = e.clientX
  p.y = e.clientY
  return p.matrixTransform(svg.getScreenCTM().inverse())
}

/**
 * Bản đồ một tầng (SVG 1000 × 440).
 * map: kết quả GET /floors/{code}/map · robots, humans: tin realtime · selectedId/onSelect: chọn robot
 * live=false: chỉ vẽ tầng (màn Tầng & bản đồ, Vị trí) · labels: mã ngắn của trạm sạc, điểm rác, đoạn hành lang
 * onPlace(x, y): đang đặt điểm, bấm lên bản đồ để chọn chỗ
 */
export function FloorMap({ map, robots = [], humans = [], selectedId, onSelect, live = true, labels = false, onPlace }) {
  const code = map.floor.code
  const here = live ? robots.filter((r) => r.floor === code) : []
  const stations = live ? map.locations.filter((l) => l.ports && l.x != null) : []
  const place = onPlace ? (e) => {
    const q = svgPoint(e)
    onPlace(q.x, q.y)
  } : undefined
  return (
    <svg viewBox={`0 0 ${map.viewBox[0]} ${map.viewBox[1]}`} role="img" aria-label={`Bản đồ ${map.floor.name}`} onClick={place} style={onPlace ? { cursor: 'crosshair' } : undefined}>
      <Rooms map={map} labels={labels} />
      {stations.map((l) => {
        const n = here.filter((r) => r.station === l.code).length
        const full = n >= l.ports
        return (
          <g key={l.code}>
            <rect x={l.x - 17} y={l.y - 33} width="34" height="13" rx="6.5" fill={full ? 'var(--warn)' : n ? 'var(--ok-soft)' : 'var(--surface)'} stroke={full ? 'var(--warn)' : 'var(--ok)'} strokeWidth="1" />
            <text x={l.x} y={l.y - 23} textAnchor="middle" fontSize="9" fontWeight="700" fill={full ? '#fff' : 'var(--fg)'}>
              {n}/{l.ports}
            </text>
          </g>
        )
      })}
      {here.filter((r) => r.route).map((r) => <RobotRoute key={r.id} robot={r} />)}
      {here.map((r) => <RobotMarker key={r.id} robot={r} selected={selectedId === r.id} onSelect={onSelect} />)}
      {live && humans.filter((h) => h.floor === code).map((h) => (
        <g key={h.incidentId} transform={`translate(${h.x + 24} ${h.y - 6})`}>
          <circle r="10" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
          <circle cy="-2.8" r="2.6" fill="var(--accent-fg)" />
          <path d="M-5,5.2Q0,-1 5,5.2Z" fill="var(--accent-fg)" />
          <text y="23" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--accent)" style={halo}>
            {h.name}
          </text>
        </g>
      ))}
    </svg>
  )
}

export function MapLegend({ robotTypes = [], live = true }) {
  return (
    <div className="legend">
      {robotTypes.map((t) => (
        <span key={t.code}>
          <i style={{ width: 10, height: 10, borderRadius: '50%', background: t.color, display: 'inline-block' }} />
          {t.name}
        </span>
      ))}
      <span>◇ trạm sạc{live ? ' (số robot đang sạc / số cổng)' : ''}</span>
      <span>● điểm gom rác</span>
      <span>| đoạn hành lang lau</span>
      <span>⏸ tạm ngưng</span>
      <span style={{ color: 'var(--crit)' }}>× mất kết nối</span>
      {live && (
        <>
          <span style={{ color: 'var(--crit)' }}>◯ ! sự cố chờ Operator</span>
          <span style={{ color: 'var(--warn)' }}>◌ tự xử lý / chờ khoa lấy hàng</span>
          <span style={{ color: 'var(--accent)' }}>◌ Operator đang giao tay</span>
        </>
      )}
    </div>
  )
}
