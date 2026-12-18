import { describe, expect, it } from 'vitest'
import { BatteryBar } from './Chips'
import { robotBattery } from '../../utils/robot'

// Robot mới đăng ký chưa gửi trạng thái lần nào: pin trong DB chỉ là số mặc định (100) → không được hiện như pin thật.
describe('robotBattery', () => {
  it('robot chưa gửi trạng thái lần nào (receivedAt = null) → không biết pin', () => {
    expect(robotBattery({ battery: 100, receivedAt: null })).toBeNull()
  })

  it('robot đã gửi trạng thái → hiện đúng pin', () => {
    expect(robotBattery({ battery: 64, receivedAt: '2026-12-17T03:00:00Z' })).toBe(64)
  })

  it('dữ liệu không có trường receivedAt (chế độ mock) → vẫn hiện pin', () => {
    expect(robotBattery({ battery: 86 })).toBe(86)
  })
})

describe('BatteryBar', () => {
  it('không biết pin → hiện dấu gạch, không vẽ thanh 100%', () => {
    const el = BatteryBar({ value: null, showPct: true })
    expect(el.props.children).toBe('—')
  })

  it('biết pin → vẫn hiện phần trăm như cũ', () => {
    const el = BatteryBar({ value: 64, showPct: true })
    expect(el.props.className).toBe('bat-row')
  })
})
