import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { rangeOf, rangeOfPick } from './days'

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-28T18:30:00Z') })) // 01:30 ngày 29/12 ở Việt Nam
afterEach(() => vi.useRealTimers())

it('ngày tính theo giờ Việt Nam, kể cả lúc nửa đêm giờ UTC chưa sang ngày', () => {
  expect(rangeOf(1)).toEqual({ from: '2026-12-29', to: '2026-12-29' })
  expect(rangeOf(7)).toEqual({ from: '2026-12-23', to: '2026-12-29' })
})

it('lựa chọn của bộ lọc ngày đổi ra from/to', () => {
  expect(rangeOfPick('all')).toEqual({})
  expect(rangeOfPick('today')).toEqual({ from: '2026-12-29', to: '2026-12-29' })
  expect(rangeOfPick('yesterday')).toEqual({ from: '2026-12-28', to: '2026-12-28' })
  expect(rangeOfPick('week')).toEqual({ from: '2026-12-23', to: '2026-12-29' })
  expect(rangeOfPick('2026-11-30')).toEqual({ from: '2026-11-30', to: '2026-11-30' })
})
