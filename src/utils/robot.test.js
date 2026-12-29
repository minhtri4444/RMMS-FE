import { expect, it } from 'vitest'
import { fleetState } from './robot'

const fleet = (...states) => states.map((displayState) => ({ displayState }))

it('robot chờ kết nối lần đầu đếm riêng: không phải sẵn sàng, cũng không phải sự cố', () => {
  expect(fleetState(fleet('idle', 'waiting', 'waiting'))).toEqual({ work: 0, idle: 1, charge: 0, wait: 2, maint: 0, susp: 0, fault: 0 })
})

it('mỗi robot chỉ nằm trong một nhóm', () => {
  const states = ['moving', 'stopped', 'returning', 'idle', 'charging', 'waiting', 'maintenance', 'suspended', 'fault', 'offline']
  const count = fleetState(fleet(...states))
  expect(count).toEqual({ work: 3, idle: 1, charge: 1, wait: 1, maint: 1, susp: 1, fault: 2 })
  expect(Object.values(count).reduce((a, b) => a + b)).toBe(states.length)
})
