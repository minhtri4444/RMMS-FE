import { expect, it } from 'vitest'
import { homesFor } from './robotHome'

const at = (code, kind, x, y, room = null, floor = 'F2') => ({ code, kind, floor, x, y, room })
const LOCATIONS = [
  at('PHARM', 'PHARMACY', 140, 192, { x: 50, y: 50, w: 180, h: 140 }),
  at('STORE', 'STORAGE', 960, 192, { x: 900, y: 50, w: 120, h: 140 }),
  at('WASTE', 'WASTE_STATION', 878, 330, { x: 870, y: 230, w: 150, h: 200 }),
  at('CS-PH', 'CHARGER', 80, 80),
  at('CS-ST', 'CHARGER', 990, 80),
  at('CS-WS', 'CHARGER', 990, 400),
  at('CLEAN', 'CLEAN_STATION', 985, 222),
  at('F3-CS', 'CHARGER', 990, 400, null, 'F3'),
]
const codes = (...args) => homesFor(...args, LOCATIONS).map((l) => l.code)

it('mỗi loại robot chỉ thấy trạm trong phòng nó làm việc', () => {
  expect(codes('WASTE_CART', 'CHARGER', 'F2')).toEqual(['CS-WS'])
  expect(codes('MED_CART', 'CHARGER', 'F2')).toEqual(['CS-PH'])
  expect(codes('SUPPLY_CART', 'CHARGER', 'F2')).toEqual(['CS-ST'])
  expect(codes('CLEAN_BOT', 'CLEAN_STATION', 'F2')).toEqual(['CLEAN'])
})

it('tầng chưa vẽ phòng thì không chặn, trừ trạm nằm trong phòng rác', () => {
  expect(codes('WASTE_CART', 'CHARGER', 'F3')).toEqual(['F3-CS'])
  const noPharmacy = LOCATIONS.filter((l) => l.code !== 'PHARM')
  expect(homesFor('MED_CART', 'CHARGER', 'F2', noPharmacy).map((l) => l.code)).toEqual(['CS-PH', 'CS-ST'])
})
