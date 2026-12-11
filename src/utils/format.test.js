import { describe, expect, it } from 'vitest'
import { durF, durS, formatDuration, minS, pctS } from './format'

// Cách viết thời gian / phần trăm trên mọi màn báo cáo
describe('Định dạng số liệu', () => {
  it.each([
    [45, '45 giây'],
    [120, '2 phút'],
    [3725, '1 giờ 2 phút'],
    [-5, '0 giây'],
  ])('formatDuration(%s) = %s', (s, text) => expect(formatDuration(s)).toBe(text))

  it.each([
    [30, '30 giây'],
    [600, '10 phút'],
    [7260, '2 giờ 1 phút'],
  ])('durS(%s) = %s', (s, text) => expect(durS(s)).toBe(text))

  it('durF ghi cả phút lẫn giây', () => {
    expect(durF(75)).toBe('1 phút 15 giây')
    expect(durF(120)).toBe('2 phút')
  })

  it('không có số liệu thì hiện gạch ngang, không hiện NaN', () => {
    expect(pctS(null)).toBe('—')
    expect(minS(undefined)).toBe('—')
  })

  it('phần trăm làm tròn', () => expect(pctS(0.876)).toBe('88%'))
})
