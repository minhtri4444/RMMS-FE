// Hình học bản đồ: khung tầng, hành lang, cửa phòng.
// CÙNG thuật toán với simulator/tools/sync_map.py (dựng world Webots), để bản đồ web và Webots giống nhau.
// Toạ độ ở đây là px của API (10 px = 1 m, y hướng xuống).

export const PX_PER_M = 10
const DOOR_W = 2 * PX_PER_M // bề rộng cửa phòng
const HALF_MAX = 2 * PX_PER_M // nửa bề rộng hành lang tối đa
const HALF_MIN = 0.6 * PX_PER_M // nửa bề rộng hành lang tối thiểu
const EPS = 1e-3

/** Kích thước khung vẽ. Tầng rộng 102 m thì khung phải 1020 px, không được cắt ở 1000. */
export function mapSize(map) {
  const [vw, vh] = map.viewBox || [1000, 440]
  if (!map.sizeM) return [vw, vh]
  return [Math.max(vw, map.sizeM[0] * PX_PER_M), Math.max(vh, map.sizeM[1] * PX_PER_M)]
}

const rectOf = (room) => [room.x, room.y, room.x + room.w, room.y + room.h]
const inside = ([x0, y0, x1, y1], x, y) => x0 <= x && x <= x1 && y0 <= y && y <= y1

/** Gộp các đoạn WAYPOINT–WAYPOINT thẳng hàng thành đường: { axis:'H', c:y, from:x0, to:x1 } hoặc axis 'V'. */
export function corridorLines(nodes, edges) {
  const at = Object.fromEntries(nodes.map((n) => [n.code, n]))
  const groups = new Map()
  for (const e of edges) {
    const a = at[e.from]
    const b = at[e.to]
    if (!a || !b || a.type !== 'WAYPOINT' || b.type !== 'WAYPOINT') continue
    let key, span
    if (Math.abs(a.y - b.y) < EPS) [key, span] = [`H:${a.y}`, [Math.min(a.x, b.x), Math.max(a.x, b.x)]]
    else if (Math.abs(a.x - b.x) < EPS) [key, span] = [`V:${a.x}`, [Math.min(a.y, b.y), Math.max(a.y, b.y)]]
    else continue // đoạn chéo: không tô sàn (robot vẫn đi được), giống Webots
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(span)
  }
  const lines = []
  for (const [key, spans] of groups) {
    const [axis, c] = [key[0], Number(key.slice(2))]
    spans.sort((p, q) => p[0] - q[0] || p[1] - q[1])
    let cur = [...spans[0]]
    for (const [s0, s1] of spans.slice(1)) {
      if (s0 <= cur[1] + EPS) cur[1] = Math.max(cur[1], s1)
      else {
        lines.push({ axis, c, from: cur[0], to: cur[1] })
        cur = [s0, s1]
      }
    }
    lines.push({ axis, c, from: cur[0], to: cur[1] })
  }
  return lines.sort((p, q) => q.to - q.from - (p.to - p.from)) // dài nhất đứng đầu = hành lang chính
}

/** Nới đường hành lang ra hai bên tới sát tường phòng gần nhất (tối đa 2 m mỗi bên). Trả [x0, y0, x1, y1]. */
export function corridorRect({ axis, c, from, to }, roomRects, [W, H]) {
  let lo = HALF_MAX
  let hi = HALF_MAX
  for (const [x0, y0, x1, y1] of roomRects) {
    if (axis === 'H') {
      if (x1 <= from || x0 >= to) continue
      if (y0 >= c) hi = Math.min(hi, y0 - c)
      else if (y1 <= c) lo = Math.min(lo, c - y1)
    } else {
      if (y1 <= from || y0 >= to) continue
      if (x0 >= c) hi = Math.min(hi, x0 - c)
      else if (x1 <= c) lo = Math.min(lo, c - x1)
    }
  }
  lo = Math.max(lo, HALF_MIN)
  hi = Math.max(hi, HALF_MIN)
  if (axis === 'H') return [Math.max(0, from), Math.max(0, c - lo), Math.min(W, to), Math.min(H, c + hi)]
  return [Math.max(0, c - lo), Math.max(0, from), Math.min(W, c + hi), Math.min(H, to)]
}

/** Cửa = chỗ đoạn a (trong phòng) → b (ngoài phòng) cắt tường. Trả { side: 'top'|'bottom'|'left'|'right', x, y }. */
export function doorOf([x0, y0, x1, y1], a, b) {
  let best = null
  const sides = [
    ['top', b.y !== a.y ? (y0 - a.y) / (b.y - a.y) : null],
    ['bottom', b.y !== a.y ? (y1 - a.y) / (b.y - a.y) : null],
    ['left', b.x !== a.x ? (x0 - a.x) / (b.x - a.x) : null],
    ['right', b.x !== a.x ? (x1 - a.x) / (b.x - a.x) : null],
  ]
  for (const [side, t] of sides) {
    if (t == null || t < 0 || t > 1) continue
    const x = a.x + (b.x - a.x) * t
    const y = a.y + (b.y - a.y) * t
    const onWall = side === 'top' || side === 'bottom' ? x0 - EPS <= x && x <= x1 + EPS : y0 - EPS <= y && y <= y1 + EPS
    if (onWall && (!best || t < best.t)) best = { t, side, x, y }
  }
  if (!best) return null
  const half = DOOR_W / 2 + 3 // cửa không sát góc phòng
  let { x, y } = best
  if (best.side === 'top' || best.side === 'bottom') x = x1 - x0 > 2 * half ? Math.min(Math.max(x, x0 + half), x1 - half) : (x0 + x1) / 2
  else y = y1 - y0 > 2 * half ? Math.min(Math.max(y, y0 + half), y1 - half) : (y0 + y1) / 2
  return { side: best.side, x, y }
}

/** Phòng không có đoạn nối ra ngoài: mở cửa ở cạnh gần điểm b nhất. */
function nearestDoor(rect, b) {
  const [x0, y0, x1, y1] = rect
  const cx = Math.min(Math.max(b.x, x0), x1)
  const cy = Math.min(Math.max(b.y, y0), y1)
  const side = [
    ['top', Math.abs(cy - y0)],
    ['bottom', Math.abs(cy - y1)],
    ['left', Math.abs(cx - x0)],
    ['right', Math.abs(cx - x1)],
  ].sort((p, q) => p[1] - q[1])[0][0]
  const out = { top: { x: cx, y: y0 - 10 }, bottom: { x: cx, y: y1 + 10 }, left: { x: x0 - 10, y: cy }, right: { x: x1 + 10, y: cy } }[side]
  return doorOf(rect, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, out)
}

/** 4 bức tường của phòng, chừa lỗ cửa. Mỗi đoạn [x1, y1, x2, y2]. */
export function wallSegments([x0, y0, x1, y1], door) {
  const walls = { top: [x0, y0, x1, y0], bottom: [x0, y1, x1, y1], left: [x0, y0, x0, y1], right: [x1, y0, x1, y1] }
  const out = []
  for (const [side, [ax, ay, bx, by]] of Object.entries(walls)) {
    if (!door || door.side !== side) {
      out.push([ax, ay, bx, by])
      continue
    }
    const half = DOOR_W / 2
    if (side === 'top' || side === 'bottom') out.push([ax, ay, door.x - half, by], [door.x + half, ay, bx, by])
    else out.push([ax, ay, bx, door.y - half], [ax, door.y + half, bx, by])
  }
  return out
}

/** Tên phòng đặt sát tường xa cửa (như biển tên trong Webots); góc đó có trạm sạc / điểm khác thì đổi sang phía kia. */
export function labelSide([x0, y0, x1, y1], door, locations, ownCode) {
  const prefer = door?.side === 'top' ? 'bottom' : 'top'
  const box = (side) => (side === 'top' ? [x0, y0, Math.min(x1, x0 + 140), y0 + 45] : [x0, y1 - 45, Math.min(x1, x0 + 140), y1])
  const blocked = (side) => locations.some((o) => o.code !== ownCode && !o.room && o.x != null && inside(box(side), o.x, o.y))
  if (!blocked(prefer)) return prefer
  const other = prefer === 'top' ? 'bottom' : 'top'
  return blocked(other) ? prefer : other
}

const CHAR_W = 0.6 // bề rộng trung bình một ký tự so với cỡ chữ
export const textWidth = (text, fs) => text.length * CHAR_W * fs
/** Mã phòng, mã robot toàn chữ hoa và số nên rộng hơn chữ thường. */
export const codeWidth = (code, fs) => textWidth(code, fs) * 1.18

/** Ngắt chữ theo từ cho vừa bề rộng; một từ dài hơn cả dòng thì để nguyên. */
export function wrapText(text, width, fs) {
  const lines = []
  for (const word of text.split(' ')) {
    const last = lines.at(-1)
    if (last && textWidth(`${last} ${word}`, fs) <= width) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

/** Góc trên trái cho khung chữ w × h trong phòng: chỗ đầu tiên không đè lên vật cản nào, không có thì chỗ đè ít nhất. */
export function labelSpot([x0, y0, x1, y1], w, h, obstacles, prefer = 'top') {
  const pad = 8
  const top = y0 + pad
  const bottom = y1 - pad - h
  let best = null
  for (const y of prefer === 'bottom' ? [bottom, (top + bottom) / 2, top] : [top, (top + bottom) / 2, bottom])
    for (const x of [x0 + pad, (x0 + x1 - w) / 2, x1 - pad - w]) {
      const hit = obstacles.reduce((sum, [a, b, c, d]) => sum + Math.max(0, Math.min(x + w, c) - Math.max(x, a)) * Math.max(0, Math.min(y + h, d) - Math.max(y, b)), 0)
      if (!best || hit < best.hit) best = { x, y, hit }
    }
  return best
}

/** Tên phòng (và mã, nếu đủ chỗ) đặt sao cho không bị robot đứng ở điểm dừng, trạm sạc hay tên robot che. */
export function roomLabel(room, fs, obstacles) {
  const [x0, , x1] = room.rect
  const width = x1 - x0 - 16
  let best = null
  for (const [part, withCode] of [[1, true], [1, false], [0.8, true], [0.8, false], [0.6, true], [0.6, false]]) {
    const lines = wrapText(room.name, width * part, fs.name)
    const w = Math.max(...lines.map((line) => textWidth(line, fs.name)), withCode ? codeWidth(room.code, fs.code) : 0)
    const h = lines.length * fs.name * 1.18 + (withCode ? fs.code * 1.3 : 0)
    const spot = labelSpot(room.rect, w, h, obstacles, room.labelAt)
    const fits = w <= width && h <= room.rect[3] - room.rect[1] - 8
    const label = { ...spot, w, h, lines, code: withCode, hit: spot.hit + (fits ? 0 : 1e6) }
    if (!label.hit) return label
    if (!best || label.hit < best.hit) best = label
  }
  return best
}

/** Toàn bộ phần tĩnh của một tầng có khung phòng: khung, hành lang, phòng + cửa + tường. */
export function floorLayout(map) {
  const size = mapSize(map)
  const nodes = map.nodes || []
  const edges = map.edges || []
  const at = Object.fromEntries(nodes.map((n) => [n.code, n]))
  const rooms = map.locations.filter((l) => l.room)
  const roomRects = rooms.map((l) => rectOf(l.room))
  const corridors = corridorLines(nodes, edges).map((line) => ({ ...line, rect: corridorRect(line, roomRects, size) }))
  const laidOut = rooms.map((l, i) => {
    const rect = roomRects[i]
    const me = { x: l.x, y: l.y }
    const outside = edges
      .filter((e) => e.from === l.code || e.to === l.code)
      .map((e) => at[e.from === l.code ? e.to : e.from])
      .filter((n) => n && !inside(rect, n.x, n.y))
    const door = (outside.length && doorOf(rect, me, outside[0])) || nearestDoor(rect, outside[0] || me)
    return { ...l, rect, door, walls: wallSegments(rect, door), labelAt: labelSide(rect, door, map.locations, l.code) }
  })
  return { size, corridors, rooms: laidOut }
}
