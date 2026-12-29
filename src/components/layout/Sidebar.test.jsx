// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { fakeApi } from '../../test/fakeApi'
import { renderScreen, USERS } from '../../test/renderScreen'
import incidents from '../../test/fixtures/incidents-open.json'

vi.mock('../../services/api/apiClient', async () => (await import('../../test/fakeApi')).apiClientMock)

const { Sidebar } = await import('./Sidebar')

const ADMIN = { id: 'u-admin', username: 'Admin12345', fullName: 'Nguyễn Quốc Bảo', role: 'ADMIN', floor: null }
const withOpen = (open) => ({ ...incidents, stats: { ...incidents.stats, open } })
const row = async (name) => screen.findByRole('link', { name: new RegExp(name) })

beforeEach(() => {
  fakeApi.reset()
  fakeApi.on('GET', '/hospital-files', { items: [] }).on('GET', '/plans/current', null).on('GET', '/users/reset-requests', { items: [] })
})

// AI chết hoặc mất broker không gắn với robot nào: đếm theo robot thì menu im lặng.
it('sự cố của hệ thống (không có robot) vẫn hiện số đỏ ở Cảnh báo & sự cố', async () => {
  fakeApi.on('GET', '/incidents', withOpen(1))
  renderScreen(<Sidebar />, { user: USERS.supervisor })
  const link = await row('Cảnh báo & sự cố')
  expect(await within(link).findByText('1')).toBeTruthy()
})

it('sự cố của robot có ngay theo robot trực tiếp, không chờ tải lại danh sách', async () => {
  fakeApi.on('GET', '/incidents', withOpen(0))
  renderScreen(<Sidebar />, { robots: [{ id: 'MED-01', floor: 'F2', incident: 'SC-101' }, { id: 'MED-02', floor: 'F2', incident: 'SC-102' }] })
  expect(within(await row('Cảnh báo & sự cố')).getByText('2')).toBeTruthy()
})

it('Admin không có màn sự cố: không hỏi API mà Admin không được đọc', async () => {
  renderScreen(<Sidebar />, { user: ADMIN })
  await waitFor(() => expect(fakeApi.calls.length).toBeGreaterThan(0))
  expect(fakeApi.called('GET', '/incidents')).toHaveLength(0)
})
