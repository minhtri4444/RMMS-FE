import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { codeWidth, floorLayout, mapSize, roomLabel, textWidth } from '../mapGeometry'

const KIND_FILL = { PHARMACY: 'var(--r-med)', STORAGE: 'var(--r-sup)', SPECIMEN: 'var(--r-spec)', WASTE_STATION: 'var(--r-waste)' }
const PHASE_COLOR = { self: 'var(--warn)', human: 'var(--accent)', decide: 'var(--crit)' }
const PHASE_TEXT = { self: 'tự xử lý', human: 'giao tay', decide: 'chờ Operator' }
const halo = { paintOrder: 'stroke', stroke: 'var(--surface)', strokeWidth: 3 }
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// Bản đồ co theo khung nhưng chữ thì không: k = số đơn vị bản đồ trên 1 px màn hình, cỡ chữ không xuống dưới mức đọc được khi chiếu.
// Khung quá nhỏ (bản đồ trong trang robot) thì dừng ở mức phòng còn chứa được tên.
const K_MAX = 1.7
const fontSizes = (k) => ({ name: Math.max(13, 12.5 * k), code: Math.max(10, 10 * k), robot: Math.max(10, 11 * k), small: Math.max(9, 10.5 * k) })
// Tên robot nằm giữa bên dưới chấm, nhưng không ra ngoài mép bản đồ
const idCenter = (x, id, fs, mapWidth) => {
  const half = codeWidth(id, fs.robot) / 2
  return Math.min(Math.max(x, half), mapWidth - half)
}

function useScale(ref, width) {
  const [k, setK] = useState(1)
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return undefined
    const watch = new ResizeObserver(([entry]) => entry.contentRect.width && setK(Math.min(K_MAX, Math.round((width / entry.contentRect.width) * 20) / 20)))
    watch.observe(ref.current)
    return () => watch.disconnect()
  }, [ref, width])
  return k
}

const isInside = (l, [x0, y0, x1, y1]) => l.x >= x0 && l.x <= x1 && l.y >= y0 && l.y <= y1

// Ô "đang sạc / số cổng" đặt cạnh trạm, về phía còn chỗ, để không đè tường phòng hay robot đang đậu
function portBox(l, fs, map, mapWidth) {
  const room = map.locations.find((o) => o.room && isInside(l, [o.room.x, o.room.y, o.room.x + o.room.w, o.room.y + o.room.h]))
  const right = room ? room.room.x + room.room.w : mapWidth
  const w = textWidth('0/0', fs.small) + 14
  const h = fs.small * 1.5
  const x = l.x + 34 + w > right - 3 ? l.x - 34 - w : l.x + 34
  return { x, y: l.y - h / 2, w, h }
}

// Chỗ robot đứng ở điểm này: chấm robot (kể cả vòng cảnh báo) và tên bên dưới, `names` robot đậu cùng chỗ
const standBoxes = (l, fs, mapWidth, names = 1) => {
  const half = codeWidth('CLEAN-01', fs.robot) / 2
  const x = idCenter(l.x, 'CLEAN-01', fs, mapWidth)
  return [
    [l.x - 18, l.y - 18, l.x + 18, l.y + 18],
    [x - half, l.y + 14, x + half, l.y + 16 + fs.robot * 1.25 * names],
  ]
}

const LABELED = ['CHARGER', 'CLEAN_STATION', 'WASTE_POINT', 'CORRIDOR']

// Màu giống world Webots: sàn tầng xám nhạt, hành lang sáng, phòng trắng; mọi phòng cùng một kiểu tường đậm.
const FLOOR_FILL = 'color-mix(in srgb, var(--muted) 16%, var(--surface))'
const WALL = 'color-mix(in srgb, var(--fg) 55%, var(--surface))'

// Phòng: nền màu theo loại, tường có chừa lỗ cửa (giống world Webots), tên đặt chỗ robot không che.
// Chấm nhỏ ngay trong cửa = điểm dừng: robot vào qua cửa rồi đứng chờ ở đó để khoa ra lấy hàng (không len vào giữa giường bệnh).
function Room({ room: l, fs, label }) {
  const kf = KIND_FILL[l.kind]
  const [x0, y0, x1, y1] = l.rect
  return (
    <g>
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={kf ? `color-mix(in srgb, ${kf} 14%, var(--surface))` : 'var(--surface)'} />
      {l.walls.map(([ax, ay, bx, by], i) => (
        <line key={i} x1={ax} y1={ay} x2={bx} y2={by} stroke={WALL} strokeWidth="2.4" strokeLinecap="square" />
      ))}
      {l.x != null && <circle cx={l.x} cy={l.y} r="3.5" fill="none" stroke={kf || 'var(--muted)'} strokeWidth="1.5" opacity=".7" />}
      <title>{`${l.name} (${l.code})`}</title>
      <text fontSize={fs.name} fontWeight="600" fill="var(--fg)">
        {label.lines.map((line, i) => (
          <tspan key={i} x={label.x} y={label.y + fs.name * (0.92 + 1.18 * i)}>
            {line}
          </tspan>
        ))}
      </text>
      {label.code && (
        <text x={label.x} y={label.y + label.lines.length * fs.name * 1.18 + fs.code * 0.95} fontSize={fs.code} fill="var(--muted)" fontFamily="var(--font-mono)">
          {l.code}
        </text>
      )}
    </g>
  )
}

// Phần tĩnh của tầng: ảnh nền, hành lang, phòng, điểm dừng. Chỉ vẽ lại khi đổi tầng hoặc bản đồ.
const Rooms = memo(function Rooms({ map, labels, picking, k }) {
  const { floor, locations } = map
  const fs = fontSizes(k)
  // Tầng vẽ bằng màn "Vẽ bản đồ": ảnh nền đã đúng tỉ lệ, không có khung phòng → không vẽ hành lang, vẽ đường đi.
  const custom = !!map.background && !locations.some((l) => l.room)
  const byCode = custom ? Object.fromEntries((map.nodes || []).map((n) => [n.code, n])) : {}
  // Tầng có khung phòng: hành lang + cửa tính từ đồ thị đường đi, cùng cách với world Webots (sync_map.py)
  const layout = useMemo(() => (custom ? null : floorLayout(map)), [custom, map])
  const [W, H] = custom ? map.viewBox : layout.size
  const parked = locations
    .filter((l) => l.ports && l.x != null)
    .flatMap((l) => {
      const b = portBox(l, fs, map, W)
      return [...standBoxes(l, fs, W, l.ports), [b.x, b.y, b.x + b.w, b.y + b.h]]
    })
  const labelOf = (room) => roomLabel(room, fs, room.x != null ? [...standBoxes(room, fs, W), ...parked] : parked)
  const onVertical = (l) => layout?.corridors.some((c) => c.axis === 'V' && Math.abs(c.c - l.x) < 1 && l.y >= c.from && l.y <= c.to)
  return (
    <>
      <rect x="0" y="0" width={W} height={H} fill={custom ? 'var(--surface)' : FLOOR_FILL} />
      {map.background && <image href={map.background} x="0" y="0" width={W} height={H} preserveAspectRatio="xMidYMid slice" opacity={custom ? 0.8 : 0.35} />}
      {custom ? (
        <>
          {(map.edges || []).map(
            (e) =>
              byCode[e.from] &&
              byCode[e.to] && (
                <line key={e.code} x1={byCode[e.from].x} y1={byCode[e.from].y} x2={byCode[e.to].x} y2={byCode[e.to].y} stroke={e.blocked ? 'var(--crit)' : 'var(--accent)'} strokeWidth="2" strokeDasharray={e.blocked ? '5 4' : undefined} opacity=".45" />
              ),
          )}
          {/* Chấm điểm dừng / trạm sạc: cho admin biết bấm vào đâu để gắn khoa (backend chỉ hút điểm trong 3 m). */}
          {(map.nodes || [])
            .filter((n) => !picking && (n.type === 'STOP' || n.type === 'CHARGER'))
            .map((n) => (
              <circle key={n.code} cx={n.x} cy={n.y} r="5" fill="var(--surface)" stroke={n.type === 'CHARGER' ? 'var(--warn)' : 'var(--accent)'} strokeWidth="2" />
            ))}
        </>
      ) : (
        <>
          {layout.corridors.map((c) => {
            const [x0, y0, x1, y1] = c.rect
            return <rect key={`${c.axis}${c.c}-${c.from}`} x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="color-mix(in srgb, var(--muted) 5%, var(--surface))" />
          })}
          {layout.corridors[0] && (
            <text
              x={(layout.corridors[0].rect[0] + layout.corridors[0].rect[2]) / 2}
              y={(layout.corridors[0].rect[1] + layout.corridors[0].rect[3]) / 2 + 4}
              textAnchor="middle"
              fontSize={Math.max(11, fs.small)}
              fill="var(--muted)"
              letterSpacing="3"
              transform={layout.corridors[0].axis === 'V' ? `rotate(-90 ${(layout.corridors[0].rect[0] + layout.corridors[0].rect[2]) / 2} ${(layout.corridors[0].rect[1] + layout.corridors[0].rect[3]) / 2})` : undefined}
            >
              HÀNH LANG {floor.code}
            </text>
          )}
          {layout.rooms.map((l) => (
            <Room key={l.code} room={l} fs={fs} label={labelOf(l)} />
          ))}
          <rect x="1" y="1" width={W - 2} height={H - 2} fill="none" stroke={WALL} strokeWidth="2.4" />
        </>
      )}
      {locations.filter((l) => !l.room && l.x != null).map((l) => {
        const edge = l.x > W - 70
        const label = labels && LABELED.includes(l.kind) && (
          <text x={edge ? l.x - 10 : l.x + 8} y={l.y - 8} textAnchor={edge ? 'end' : undefined} fontSize={fs.small} fill="var(--muted)" fontFamily="var(--font-mono)">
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
        // Mốc chia đoạn lau: chỉ hiện ở màn quản trị (labels). Màn vận hành đã thấy đường robot lau đang chạy.
        if (l.kind === 'CORRIDOR' && !labels) return null
        if (l.kind === 'CORRIDOR')
          return (
            <g key={l.code}>
              {onVertical(l) ? (
                <line x1={l.x - 12} y1={l.y} x2={l.x + 12} y2={l.y} stroke="var(--r-clean)" strokeWidth="2" opacity=".6" />
              ) : (
                <line x1={l.x} y1={l.y - 12} x2={l.x} y2={l.y + 12} stroke="var(--r-clean)" strokeWidth="2" opacity=".6" />
              )}
              {label}
            </g>
          )
        return (
          <g key={l.code}>
            <rect x={l.x - 7} y={l.y - 7} width="14" height="14" rx="3" fill={KIND_FILL[l.kind] || 'var(--muted)'} opacity=".9" stroke="var(--surface)" strokeWidth="2" />
            <text x={l.x + 11} y={l.y + 4} fontSize={fs.robot} fontWeight="600" fill="var(--fg)" style={halo}>
              {l.name}
            </text>
          </g>
        )
      })}
    </>
  )
})

function RobotRoute({ robot, fs }) {
  const { route, color } = robot
  const col = route.stuck ? 'var(--crit)' : color
  return (
    <g>
      <polyline points={route.points.map((p) => p.join(',')).join(' ')} fill="none" stroke={col} strokeWidth="2.2" strokeDasharray={route.stuck ? '2 6' : '5 5'} strokeLinecap="round" opacity=".65" />
      {route.stops.map((s) => (
        <g key={s.n}>
          <circle cx={s.x} cy={s.y} r={fs.small * 0.85} fill="var(--surface)" stroke={col} strokeWidth="1.5" />
          <text x={s.x} y={s.y + fs.small * 0.36} textAnchor="middle" fontSize={fs.small} fontWeight="700" fill={col}>
            {s.n}
          </text>
        </g>
      ))}
    </g>
  )
}

function RobotMarker({ robot: r, selected, onSelect, fs, stack = 0, anchor = null, mapWidth = 1000 }) {
  const off = !r.isConnected
  const sus = !off && r.displayState === 'suspended'
  const inc = r.incident
  const pc = inc ? PHASE_COLOR[inc.phase] || PHASE_COLOR.decide : null
  const label = inc ? `${inc.id} · ${PHASE_TEXT[inc.phase] || PHASE_TEXT.decide}` : ''
  const w = textWidth(label, fs.small) + 14
  const h = fs.small * 1.7
  // Giữ badge sự cố luôn nằm gọn bên trong chiều ngang bản đồ, không bị cắt mép phải/trái
  const pillDx = inc ? Math.max(w / 2 + 6 - r.x, Math.min(mapWidth - w / 2 - 6 - r.x, 0)) : 0
  // robot đứng gần nhau (cùng trạm/phòng): tên xếp thành hàng gọn bên dưới, không đè lên nhau hay ô cổng sạc
  const at = anchor || r
  const dx = idCenter(at.x, r.id, fs, mapWidth) - r.x
  const labelY = at.y - r.y + 15 + fs.robot * (1 + 1.25 * stack)
  const subY = labelY + fs.small * 1.2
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
      {selected && <circle r="19" fill={r.color} opacity=".18" />}
      {inc ? (
        <>
          <circle className="inc-pulse" r="22" fill={pc} opacity=".16" />
          <circle r="17" fill="none" stroke={pc} strokeWidth="2.5" strokeDasharray={inc.phase === 'self' ? '4 3' : inc.phase === 'human' ? '1 5' : undefined} strokeLinecap="round" />
        </>
      ) : off ? (
        <circle r="16" fill="none" stroke="var(--crit)" strokeWidth="2" strokeDasharray="3 3" />
      ) : r.operatorStopped ? (
        <circle r="17" fill="none" stroke="var(--crit)" strokeWidth="2.5" />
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
      ) : r.operatorStopped ? (
        <rect x="-4" y="-4" width="8" height="8" rx="1" fill="#fff" />
      ) : r.displayState === 'charging' ? (
        <path d="M1.6,-6.6L-4,1.2H-0.4L-1.6,6.6L4,-1.2H0.4Z" fill="#fff" />
      ) : r.displayState === 'maintenance' ? (
        <text y="3.8" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">M</text>
      ) : null}
      <text x={dx} y={labelY} textAnchor="middle" fontSize={fs.robot} fontWeight="600" fill="var(--fg)" style={halo}>
        {r.id}
      </text>
      {r.await ? (
        <text x={dx} y={subY} textAnchor="middle" fontSize={fs.small} fontWeight="700" fill="var(--warn)" style={halo}>
          chờ lấy {mmss(r.await.secondsLeft)}
        </text>
      ) : r.waitingForPort ? (
        <text x={dx} y={subY} textAnchor="middle" fontSize={fs.small} fontWeight="700" fill="var(--warn)" style={halo}>
          chờ cổng sạc
        </text>
      ) : r.operatorStopped && !inc ? (
        <text x={dx} y={subY} textAnchor="middle" fontSize={fs.small} fontWeight="700" fill="var(--crit)" style={halo}>
          dừng khẩn
        </text>
      ) : null}
      {inc && (
        <g transform={`translate(${pillDx} ${-22 - h / 2})`}>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={pc} />
          <text y={fs.small * 0.36} textAnchor="middle" fontSize={fs.small} fontWeight="700" fill="#fff">
            {label}
          </text>
        </g>
      )}
    </g>
  )
}

// Màn Vị trí: mỗi điểm dừng / trạm sạc của bản đồ là một nút bấm.
// Chưa đặt tên: viền nét đứt + dấu "+". Đã đặt tên: vòng xanh quanh điểm. Không có chỗ nào khác bấm được → không đặt sai chỗ.
function NodePicker({ pick }) {
  return pick.nodes.map((n) => {
    const on = pick.selected === n.code
    const free = !n.location
    const col = n.type === 'CHARGER' ? 'var(--warn)' : 'var(--accent)'
    const tip = free ? `${n.code} · chưa đặt tên — bấm để đặt tên` : `${n.location.name} (${n.code}) — bấm để sửa`
    return (
      <g
        key={n.code}
        className="node-pick"
        transform={`translate(${n.x} ${n.y})`}
        onClick={() => pick.onPick(n)}
        role="button"
        tabIndex={0}
        aria-label={tip}
        onKeyDown={(e) => e.key === 'Enter' && pick.onPick(n)}
      >
        <title>{tip}</title>
        <circle r="16" fill="transparent" />
        {on && <circle r="15" fill="var(--accent)" opacity=".18" />}
        {free ? (
          <>
            <circle className="ring" r="9" fill="var(--surface)" stroke={col} strokeWidth="2" strokeDasharray="3 2.5" />
            <path d="M-4,0H4M0,-4V4" stroke={col} strokeWidth="2" strokeLinecap="round" />
          </>
        ) : (
          <circle className="ring" r="11" fill="none" stroke="var(--accent)" strokeWidth={on ? 3 : 1.5} opacity={on ? 1 : 0.6} />
        )}
      </g>
    )
  })
}

/**
 * Bản đồ một tầng (SVG, 10 px = 1 m; tầng 102 m × 44 m → 1020 × 440).
 */
export function FloorMap({ map, robots = [], humans = [], selectedId, onSelect, live = true, labels = false, pick }) {
  const code = map.floor.code
  const here = live ? robots.filter((r) => r.floor === code) : []
  const stations = live ? map.locations.filter((l) => l.ports && l.x != null) : []
  const custom = !!map.background && !map.locations.some((l) => l.room)
  const [W, H] = custom ? map.viewBox : mapSize(map)
  const svg = useRef(null)
  const k = useScale(svg, custom ? W : W + 8)
  const fs = fontSizes(k)
  return (
    // tầng có khung phòng: chừa lề 4 px để tường sát mép tầng không bị cắt nửa nét
    <svg ref={svg} viewBox={custom ? `0 0 ${W} ${H}` : `-4 -4 ${W + 8} ${H + 8}`} role="img" aria-label={`Bản đồ ${map.floor.name}`}>
      <Rooms map={map} labels={labels} picking={!!pick} k={k} />
      {stations.map((l) => {
        const n = here.filter((r) => r.station === l.code).length
        const full = n >= l.ports
        const b = portBox(l, fs, map, W)
        return (
          <g key={l.code}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.h / 2} fill={full ? 'var(--warn)' : n ? 'var(--ok-soft)' : 'var(--surface)'} stroke={full ? 'var(--warn)' : 'var(--ok)'} strokeWidth="1" />
            <text x={b.x + b.w / 2} y={l.y + fs.small * 0.36} textAnchor="middle" fontSize={fs.small} fontWeight="700" fill={full ? '#fff' : 'var(--fg)'}>
              {n}/{l.ports}
            </text>
          </g>
        )
      })}
      {here.filter((r) => r.route).map((r) => <RobotRoute key={r.id} robot={r} fs={fs} />)}
      {here.map((r, idx) => {
        const near = here.filter((o, j) => j < idx && Math.abs(o.x - r.x) < fs.robot * 5.8 && Math.abs(o.y - r.y) < fs.robot * 3.4)
        return <RobotMarker key={r.id} robot={r} selected={selectedId === r.id} onSelect={onSelect} fs={fs} stack={near.length} anchor={near[0] || null} mapWidth={W} />
      })}
      {pick && <NodePicker pick={pick} />}
      {live && humans.filter((h) => h.floor === code).map((h) => (
        <g key={h.incidentId} transform={`translate(${h.x + 24} ${h.y - 6})`}>
          <circle r="10" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
          <circle cy="-2.8" r="2.6" fill="var(--accent-fg)" />
          <path d="M-5,5.2Q0,-1 5,5.2Z" fill="var(--accent-fg)" />
          <text y={13 + fs.small} textAnchor="middle" fontSize={fs.small} fontWeight="700" fill="var(--accent)" style={halo}>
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
          <i className="lg-dot" style={{ background: t.color }} />
          {t.name}
        </span>
      ))}
      <span>
        <i className="lg-dm" />
        Trạm sạc
      </span>
      <span>
        <i className="lg-dot" style={{ background: 'var(--r-waste)' }} />
        Điểm rác
      </span>
      <span>
        <i className="lg-dot" style={{ background: 'none', border: '1.5px solid var(--muted)' }} />
        Điểm dừng trong phòng
      </span>
      {live && (
        <>
          <span style={{ color: 'var(--crit)' }}>
            <i className="lg-ring" />
            Sự cố
          </span>
          <span style={{ color: 'var(--warn)' }}>
            <i className="lg-ring dash" />
            Tự xử lý / chờ lấy hàng
          </span>
          <span style={{ color: 'var(--accent)' }}>
            <i className="lg-ring dash" />
            Đang giao tay
          </span>
        </>
      )}
    </div>
  )
}
