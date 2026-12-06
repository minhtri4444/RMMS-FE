// Bản đồ dẫn đường của mock (docs/03 D1–D4). Phiên bản 1 của mỗi tầng là đồ thị graphOf() của engine; tầng trống chưa có bản nào.
// Engine vẫn tìm đường bằng graphOf(): khoá đoạn đường và bản đồ phát hành chỉ được lưu và hiện lại, không đổi đường đi (docs/06 §3.18).
import * as sim from './simulation'

const { S } = sim
export const SIZE_M = [100, 44] // khung 1000 × 440 px, 10 px = 1 m
const NAV = {}

const round1 = (v) => Math.round(v * 10) / 10

// Nút và đoạn đường hiện tại theo vị trí của tầng (px, như GET /floors/{code}/map)
export function liveGraph(floor) {
  sim.gReset()
  const G = sim.graphOf(floor)
  const station = (id) => {
    const l = sim.loc(id)
    return l && sim.isStation(l)
  }
  return {
    nodes: Object.values(G.n).map((n) => ({ code: n.id, type: !n.real ? 'WAYPOINT' : station(n.id) ? 'CHARGER' : 'STOP', x: round1(n.x), y: round1(n.y) })),
    edges: G.edges.map(([a, b]) => ({
      code: `${a}~${b}`,
      from: a,
      to: b,
      length: round1(Math.hypot(G.n[a].x - G.n[b].x, G.n[a].y - G.n[b].y) / 10),
      bidirectional: true,
    })),
  }
}

export function navOf(floor) {
  if (!NAV[floor]) {
    const g = liveGraph(floor)
    NAV[floor] = {
      mode: 'NORMAL',
      blocked: {},
      versions: g.nodes.length
        ? [{ version: 1, status: 'PUBLISHED', nodes: g.nodes.length, edges: g.edges.length, importedAt: '—', importedBy: null, publishedAt: '—' }]
        : [],
    }
  }
  return NAV[floor]
}

export const dropNav = (floor) => delete NAV[floor]
export const copyNav = (from, to) => {
  NAV[to] = { ...JSON.parse(JSON.stringify(navOf(from))), mode: 'NORMAL', blocked: {} }
  NAV[to].versions = NAV[to].versions.filter((v) => v.status === 'PUBLISHED').map((v) => ({ ...v, version: 1 }))
}

export const publishedVersion = (floor) => navOf(floor).versions.find((v) => v.status === 'PUBLISHED')?.version ?? null

export const activeTrips = (floor) =>
  S.trips.filter((t) => t.status === 'active' && S.robots.find((r) => r.id === t.robotId)?.floor === floor).length

// DRAINING mà không còn chuyến chạy trên tầng thì coi là đang bảo trì
export function modeOf(floor) {
  const nav = navOf(floor)
  if (nav.mode !== 'DRAINING') return nav.mode
  return activeTrips(floor) ? 'DRAINING' : 'MAINTENANCE'
}

export function mapGraph(floor) {
  const nav = navOf(floor)
  const g = liveGraph(floor)
  return {
    nodes: g.nodes,
    edges: g.edges.map((e) => ({ ...e, blocked: e.code in nav.blocked, reason: nav.blocked[e.code] ?? null })),
  }
}
