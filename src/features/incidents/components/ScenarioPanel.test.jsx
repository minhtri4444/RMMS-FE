// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { fakeApi } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)

const { ScenarioPanel } = await import('./ScenarioPanel')

const item = (code, label) => ({ code, label })
beforeEach(() => fakeApi.reset())

it('danh sách giả lập không bày tình huống AI hỏng, các tình huống khác vẫn đủ', async () => {
  fakeApi.on('GET', '/dev/scenarios?code=B2', {
    groups: [
      { label: 'B · Robot', items: [item('B2', 'B2 · Robot hỏng khi đã lấy hàng')] },
      { label: 'E · Hệ thống', items: [item('E1', 'E1 · Tới giờ lịch mà không có robot'), item('E3', 'E3 · AI Scheduler không phản hồi')] },
    ],
    needsRobot: false, ready: [], forward: [], rows: [], docRows: [], autoLabel: '',
  })
  renderScreen(<ScenarioPanel onCreated={vi.fn()} />)
  expect(await screen.findByRole('option', { name: /^E1/ })).toBeTruthy()
  expect(screen.getByRole('option', { name: /^B2/ })).toBeTruthy()
  expect(screen.queryByRole('option', { name: /^E3/ })).toBeNull()
})
