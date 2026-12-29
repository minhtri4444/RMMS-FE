// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'
import hospitalFiles from '../../../test/fixtures/hospital-files.json'
import items from '../../../test/fixtures/items.json'
import missionTypes from '../../../test/fixtures/mission-types.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)

const { CreateTaskPage } = await import('./CreateTaskPage')

const tab = (name) => screen.getByRole('tab', { name: new RegExp(name) })
const chosen = () => screen.getAllByRole('tab').filter((t) => t.getAttribute('aria-selected') === 'true').map((t) => t.textContent)

beforeEach(() => {
  sessionStorage.clear()
  fakeApi.reset()
  fakeApi
    .on('GET', '/hospital-files', hospitalFiles)
    .on('GET', '/imports', { items: [] })
    .on('GET', '/items', items)
    .on('GET', '/mission-types', missionTypes)
    .on('GET', '/locations?kind=DEPT', { items: [] })
})

it('lần đầu mở tab Import, tab ghi số file bệnh viện chưa mở', async () => {
  renderScreen(<CreateTaskPage />)
  const news = hospitalFiles.items.filter((f) => !f.imported).length
  expect(await within(tab('Import Excel')).findByText(String(news))).toBeTruthy()
  expect(chosen()[0]).toMatch(/^Import Excel/)
})

it('rời màn rồi quay lại: mở đúng tab đã dùng lần trước', async () => {
  const first = renderScreen(<CreateTaskPage />)
  await userEvent.click(tab('Tạo đơn lẻ'))
  first.unmount()
  renderScreen(<CreateTaskPage />)
  expect(chosen()).toEqual(['Tạo đơn lẻ'])
})
