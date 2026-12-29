import { describe, expect, it } from 'vitest'
import F2 from './__fixtures__/F2-map-v3.json'
import { corridorLines, doorOf, floorLayout, labelSide, labelSpot, mapSize, roomLabel, textWidth, wallSegments, wrapText } from './mapGeometry'

// Bản đồ web phải giống world Webots. Số liệu "kỳ vọng" dưới đây lấy từ
// simulator/map/F2.json do tools/sync_map.py sinh ra (đổi mét → px: x·10, (44 − y)·10).
const WEBOTS_F2_CORRIDORS = ['30,190,1000,230', '445,210,485,340', '465,330,845,350', '825,210,865,340']
const WEBOTS_F2_DOORS = {
  'F2-PHARM': 'bottom', 'F2-WARD-A': 'bottom', 'F2-WARD-B': 'bottom', 'F2-PEDS': 'bottom', 'F2-STORE': 'bottom',
  'F2-ICU': 'top', 'F2-CARD': 'top', 'F2-BLOOD': 'bottom', 'F2-LAB': 'bottom', 'F2-SURG': 'top', 'F2-RESP': 'top',
  'F2-WASTE': 'left',
}

describe('Bản đồ F2 v3 giống world Webots', () => {
  const layout = floorLayout(F2)

  it('khung vẽ đủ 102 m × 44 m (1020 × 440), không cắt phòng ở mép phải', () => {
    expect(layout.size).toEqual([1020, 440])
    const right = Math.max(...layout.rooms.map((r) => r.rect[2]))
    expect(right).toBeLessThanOrEqual(layout.size[0])
  })

  it('có đủ 4 đoạn hành lang (chính + nhánh rẽ + vòng dưới), đúng vị trí như Webots', () => {
    expect(layout.corridors.map((c) => c.rect.map(Math.round).join(',')).sort()).toEqual([...WEBOTS_F2_CORRIDORS].sort())
    expect(layout.corridors[0].rect.map(Math.round).join(',')).toBe('30,190,1000,230') // dài nhất = hành lang chính
  })

  it.each(Object.entries(WEBOTS_F2_DOORS))('cửa %s mở ở cạnh %s', (code, side) => {
    expect(layout.rooms.find((r) => r.code === code).door.side).toBe(side)
  })

  it('cửa nằm trên tường của phòng và hướng ra hành lang', () => {
    for (const r of layout.rooms) {
      const [x0, y0, x1, y1] = r.rect
      const { side, x, y } = r.door
      if (side === 'top' || side === 'bottom') {
        expect(y).toBe(side === 'top' ? y0 : y1)
        expect(x).toBeGreaterThan(x0)
        expect(x).toBeLessThan(x1)
      } else {
        expect(x).toBe(side === 'left' ? x0 : x1)
        expect(y).toBeGreaterThan(y0)
        expect(y).toBeLessThan(y1)
      }
    }
  })

  it('tên Phòng thuốc không bị trạm sạc ở góc trên đè lên → chuyển xuống dưới', () => {
    expect(layout.rooms.find((r) => r.code === 'F2-PHARM').labelAt).toBe('bottom')
    expect(layout.rooms.find((r) => r.code === 'F2-WARD-A').labelAt).toBe('top') // cửa dưới, góc trên trống
  })
})

describe('Các hàm hình học', () => {
  it('khung vẽ: không có sizeM thì dùng viewBox của API', () => {
    expect(mapSize({ viewBox: [1000, 440] })).toEqual([1000, 440])
    expect(mapSize({ viewBox: [1000, 440], sizeM: [80, 30] })).toEqual([1000, 440])
  })

  it('gộp các đoạn thẳng hàng nối tiếp thành một hành lang, bỏ đoạn chéo và đoạn vào phòng', () => {
    const nodes = [
      { code: 'A', type: 'WAYPOINT', x: 0, y: 100 },
      { code: 'B', type: 'WAYPOINT', x: 50, y: 100 },
      { code: 'C', type: 'WAYPOINT', x: 120, y: 100 },
      { code: 'D', type: 'WAYPOINT', x: 200, y: 180 }, // chéo
      { code: 'S', type: 'STOP', x: 50, y: 40 }, // vào phòng
    ]
    const edges = [
      { from: 'A', to: 'B' },
      { from: 'C', to: 'B' },
      { from: 'C', to: 'D' },
      { from: 'B', to: 'S' },
    ]
    expect(corridorLines(nodes, edges)).toEqual([{ axis: 'H', c: 100, from: 0, to: 120 }])
  })

  it('cửa không sát góc phòng (cách góc ít nhất nửa cửa + 3 px)', () => {
    const door = doorOf([0, 0, 100, 80], { x: 2, y: 40 }, { x: 2, y: 120 })
    expect(door).toEqual({ side: 'bottom', x: 13, y: 80 })
  })

  it('tường chừa đúng một lỗ cửa rộng 2 m (20 px)', () => {
    const walls = wallSegments([0, 0, 100, 80], { side: 'bottom', x: 50, y: 80 })
    expect(walls).toHaveLength(5)
    expect(walls).toContainEqual([0, 80, 40, 80])
    expect(walls).toContainEqual([60, 80, 100, 80])
  })

  it('tên phòng: mặc định xa cửa; cả hai phía đều vướng thì giữ phía xa cửa', () => {
    const rect = [0, 0, 160, 140]
    expect(labelSide(rect, { side: 'bottom' }, [], 'R')).toBe('top')
    expect(labelSide(rect, { side: 'top' }, [], 'R')).toBe('bottom')
    const both = [
      { code: 'C1', x: 20, y: 20 },
      { code: 'C2', x: 20, y: 120 },
    ]
    expect(labelSide(rect, { side: 'bottom' }, both, 'R')).toBe('top')
  })
})

describe('Tên phòng trên bản đồ', () => {
  const fs = { name: 20, code: 16 }
  const room = { name: 'Khoa Ngoại tổng hợp', code: 'F2-SURG', rect: [0, 0, 160, 90], labelAt: 'top' }
  const over = (l, [a, b, c, d]) => l.x < c && l.x + l.w > a && l.y < d && l.y + l.h > b

  it('ngắt theo từ cho vừa bề rộng, một từ quá dài thì để nguyên', () => {
    expect(wrapText('Khoa Ngoại tổng hợp', textWidth('Khoa Ngoại', 20), 20)).toEqual(['Khoa Ngoại', 'tổng hợp'])
    expect(wrapText('Phòng', 10, 20)).toEqual(['Phòng'])
  })

  it('không có gì vướng thì nằm ở góc ưu tiên, có robot đứng đó thì dời đi', () => {
    expect(labelSpot([0, 0, 200, 100], 60, 20, [])).toMatchObject({ x: 8, y: 8, hit: 0 })
    const robot = [0, 0, 80, 40]
    const moved = labelSpot([0, 0, 200, 100], 60, 20, [robot])
    expect(moved.hit).toBe(0)
    expect(over({ ...moved, w: 60, h: 20 }, robot)).toBe(false)
  })

  it('chật chỗ thì bỏ mã phòng trước, không để tên tràn ra ngoài tường', () => {
    const label = roomLabel(room, fs, [[0, 60, 160, 90]])
    expect(label).toMatchObject({ code: false, hit: 0, lines: ['Khoa Ngoại', 'tổng hợp'] })
    expect(label.y + label.h).toBeLessThanOrEqual(room.rect[3])
  })

  it('phòng bị che hết: vẫn hiện tên bên trong phòng, chỗ bị che ít nhất', () => {
    const label = roomLabel(room, fs, [[0, 0, 160, 90]])
    expect(label.hit).toBeGreaterThan(0)
    expect(label.x).toBeGreaterThanOrEqual(room.rect[0])
    expect(label.x + label.w).toBeLessThanOrEqual(room.rect[2])
  })
})
