import * as sim from '../simulation'
import { route } from '../router'
import { notFound } from '../errors'
import { floorDto, locationDto, robotDto, robotTypeDto, retiredDto, humanMarkers, itemDto, clock } from '../dto'
import { SIZE_M, mapGraph, modeOf, publishedVersion } from '../navMap'
import { invalidate } from '../realtime'

const { S } = sim
const scoped = (fn) => sim.inFloor(fn)

route('GET', '/floors', ({ user }) => scoped(() => ({ items: S.floors.map((f) => floorDto(f, user.role === 'admin', modeOf(f.code))) })))

route('GET', '/floors/:code/map', ({ params }) =>
  scoped(() => {
    const f = S.floors.find((x) => x.code === params.code)
    if (!f) throw notFound('Tầng này không còn tồn tại')
    return {
      floor: { code: f.code, name: f.name },
      viewBox: [1000, 440],
      corridorY: sim.CORR_Y,
      locations: S.locs.filter((l) => l.floor === f.code).map(locationDto),
      version: publishedVersion(f.code),
      background: f.bg || null,
      sizeM: SIZE_M,
      ...mapGraph(f.code),
    }
  }),
)

route('GET', '/locations', ({ query, user }) =>
  scoped(() => ({
    items: S.locs
      .filter((l) => (!query.floor || l.floor === query.floor) && (!query.kind || l.kind === query.kind))
      .map((l) => ({
        ...locationDto(l),
        floorName: (S.floors.find((f) => f.code === l.floor) || {}).name,
        usedBy: user.role === 'admin' ? sim.locUse(l) : null,
        blockers: user.role === 'admin' ? sim.locBlockers(l) : null,
      })),
  })),
)

route('GET', '/items', ({ query }) => ({
  items: S.items.filter((i) => !query.missionType || i.type === query.missionType).map(itemDto),
  maxPerRow: sim.QMAX,
}))

route('GET', '/mission-types', () => ({
  items: Object.entries(sim.MTYPE).map(([code, m]) => ({
    code,
    name: m.name,
    mode: m.mode,
    robotType: m.robot,
    enabled: !!m.enabled,
    confirmTimeout: m.confirmTimeout || null,
    description: m.desc,
  })),
}))

route('GET', '/robot-types', () => ({ items: Object.keys(sim.RTYPE).map(robotTypeDto) }))

route('GET', '/config', () => ({ ...S.config, priorities: sim.PRI }))

export const liveRobots = () => scoped(() => ({ robots: S.robots.map(robotDto), humans: humanMarkers() }))

route('GET', '/robots', ({ query, user }) => {
  const data = liveRobots()
  const robots = data.robots.filter((r) => !query.floor || r.floor === query.floor)
  if (user.role !== 'admin') return { ...data, robots }
  return { ...data, robots, retired: S.retired.map(retiredDto), fresh: S.robots.filter(sim.robotFresh).map((r) => r.id) }
})

route('GET', '/events', () => ({
  items: S.events.slice(-60).reverse().map((e, i) => ({ id: S.events.length - i, time: clock(e.t), kind: e.kind, text: e.text })),
}))

// Điều khiển mô phỏng: chỉ có ở chế độ mock (tương ứng POST /dev/scenarios trong danh sách API)
const devState = () => ({ frozen: !!S.freeze, speed: S.speed, aiDown: !!S.aiDown, simulateNoShow: !!S.simMiss })

route('GET', '/dev/state', devState)

route('PATCH', '/dev/state', ({ body }) => {
  if ('frozen' in body) {
    S.freezeAuto = false
    S.freeze = !!body.frozen
  }
  if ('speed' in body && [1, 5, 10, 30, 60].includes(+body.speed)) S.speed = +body.speed
  if ('aiDown' in body) S.aiDown = !!body.aiDown
  if ('simulateNoShow' in body) S.simMiss = !!body.simulateNoShow
  invalidate('dev')
  return devState()
})
