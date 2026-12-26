// Trạm nhà hợp lệ của một loại robot: mỗi loại nghỉ trong đúng phòng nó làm việc (thuốc ở Phòng thuốc, vật tư ở Kho, rác ở Trạm rác).
// Tầng chưa vẽ phòng đó thì không có gì để so, chỉ còn cấm xe khác vào phòng rác. Backend kiểm lại đúng luật này khi lưu (ROBOTS_HOME_INVALID).
const HOME_ROOM = { MED_CART: 'PHARMACY', SUPPLY_CART: 'STORAGE', WASTE_CART: 'WASTE_STATION' }
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h

export function homesFor(type, homeKind, floor, locations) {
  const here = locations.filter((l) => l.floor === floor)
  const homes = here.filter((l) => l.kind === homeKind)
  const own = HOME_ROOM[type]
  if (!own || homeKind !== 'CHARGER') return homes
  const isIn = (h, kind) => here.some((l) => l.kind === kind && l.room && inside(h, l.room))
  const drawn = here.some((l) => l.kind === own && l.room)
  return homes.filter((h) => h.x == null || h.y == null || (drawn ? isIn(h, own) : !isIn(h, 'WASTE_STATION')))
}
