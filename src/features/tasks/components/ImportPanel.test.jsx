// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi, fail } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'
import hospitalFiles from '../../../test/fixtures/hospital-files.json'
import draftWithErrors from '../../../test/fixtures/import-draft-co-loi.json'
import draftAllRed from '../../../test/fixtures/import-draft-hospital-file.json'
import committed from '../../../test/fixtures/import-commit.json'
import imports from '../../../test/fixtures/imports.json'
import items from '../../../test/fixtures/items.json'
import missionTypes from '../../../test/fixtures/mission-types.json'
import robotTypes from '../../../test/fixtures/robot-types.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
vi.mock('../../../utils/notify', () => ({ notify: vi.fn(), setNotifyNavigator: vi.fn() }))

const { ImportPanel } = await import('./ImportPanel')

// Màn Tạo nhiệm vụ → Import Excel (luồng chính của Operator). Dữ liệu mẫu lấy từ backend thật.
beforeEach(() => {
  fakeApi.reset()
  fakeApi
    .on('GET', '/hospital-files', hospitalFiles)
    .on('GET', '/imports', imports)
    .on('GET', '/imports/current', { draft: null })
    .on('GET', '/items', items)
    .on('GET', '/mission-types', missionTypes)
    .on('GET', '/robot-types', robotTypes)
})

const openFirstFile = async () => {
  await userEvent.click((await screen.findAllByRole('button', { name: 'Mở' }))[2]) // yeu-cau-dot-9h12.xlsx
}

describe('ImportPanel', () => {
  it('liệt kê file bệnh viện gửi hôm nay, mỗi file có nút Mở', async () => {
    renderScreen(<ImportPanel />, { path: '/tasks/new' })
    expect(await screen.findByText('yeu-cau-dot-9h12.xlsx')).toBeTruthy()
    expect(screen.getByText('mau-xet-nghiem-9h19.xlsx')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Mở' })).toHaveLength(3)
  })

  it('mở file: dòng đúng tick xanh, dòng sai ghi lý do (không lộ mã luật C1/C3), nút tạo đếm đúng số nhiệm vụ', async () => {
    fakeApi.on('POST', '/hospital-files/FILE-1/import', { ...draftWithErrors, fileId: 'FILE-1' })
    renderScreen(<ImportPanel />, { path: '/tasks/new' })
    await openFirstFile()

    expect(await screen.findByText('3 hợp lệ')).toBeTruthy()
    expect(screen.getByText('5 lỗi')).toBeTruthy()
    expect(screen.getAllByText('✓ Hợp lệ')).toHaveLength(3)
    const bad = screen.getByText(/Không có khoa “F2-WARD-Z” trên bản đồ/)
    expect(bad.textContent).not.toMatch(/\(C1\)/)
    expect(screen.getByText(/Khoa Sản thuộc Tầng 3/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tạo 3 nhiệm vụ' }).disabled).toBe(false)
    expect(screen.getByText('Đang kiểm tra')).toBeTruthy() // file vừa mở không còn nút Mở
  })

  it('file toàn dòng sai thì không cho tạo nhiệm vụ', async () => {
    fakeApi.on('POST', '/hospital-files/FILE-3/import', draftAllRed)
    renderScreen(<ImportPanel />, { path: '/tasks/new' })
    await userEvent.click((await screen.findAllByRole('button', { name: 'Mở' }))[0])
    expect(await screen.findByText('5 lỗi')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tạo 0 nhiệm vụ' }).disabled).toBe(true)
  })

  it('bấm Tạo nhiệm vụ: gửi lệnh commit đúng bản nháp rồi chuyển sang màn Điều phối', async () => {
    fakeApi
      .on('POST', '/hospital-files/FILE-1/import', { ...draftWithErrors, fileId: 'FILE-1' })
      .on('POST', `/imports/${draftWithErrors.id}/commit`, committed)
    const { location } = renderScreen(<ImportPanel />, { path: '/tasks/new' })
    await openFirstFile()
    await userEvent.click(await screen.findByRole('button', { name: 'Tạo 3 nhiệm vụ' }))

    await waitFor(() => expect(location.current.pathname).toBe('/dispatch'))
    expect(fakeApi.called('POST', `/imports/${draftWithErrors.id}/commit`)).toHaveLength(1)
  })

  it('mở file khác khi đang có bản nháp: bỏ bản nháp cũ trước', async () => {
    fakeApi
      .on('POST', '/hospital-files/FILE-1/import', { ...draftWithErrors, fileId: 'FILE-1' })
      .on('POST', '/hospital-files/FILE-3/import', draftAllRed)
      .on('DELETE', `/imports/${draftWithErrors.id}`, null)
    renderScreen(<ImportPanel />, { path: '/tasks/new' })
    await openFirstFile()
    await screen.findByText('3 hợp lệ')
    await userEvent.click(screen.getAllByRole('button', { name: 'Mở' })[0])

    expect(await screen.findByText('5 lỗi')).toBeTruthy()
    expect(fakeApi.called('DELETE', `/imports/${draftWithErrors.id}`)).toHaveLength(1)
  })

  it('bản nháp chưa xong từ lần trước tự hiện lại khi quay về màn hình', async () => {
    fakeApi.on('GET', '/imports/current', { draft: { ...draftWithErrors, fileId: 'FILE-1' } })
    renderScreen(<ImportPanel />, { path: '/tasks/new' })
    expect(await screen.findByRole('heading', { name: 'T2_02_CO-LOI_3-dung-5-sai.xlsx' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tạo 3 nhiệm vụ' })).toBeTruthy()
  })

  it('file không đọc được: báo lỗi kèm tên file, không hiện bảng nháp', async () => {
    fakeApi.on('POST', '/hospital-files/FILE-1/import', fail('IMPORT_INVALID_FILE', 'File không đúng mẫu RMMS', 400))
    renderScreen(<ImportPanel />, { path: '/tasks/new' })
    await openFirstFile()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('yeu-cau-dot-9h12.xlsx:')).toBeTruthy()
    expect(alert.textContent).toMatch('File không đúng mẫu RMMS')
    expect(screen.queryByRole('button', { name: /^Tạo \d+ nhiệm vụ$/ })).toBeNull()
  })

  it('lịch sử import hôm nay: hiện lô, số dòng đúng/sai và số nhiệm vụ đã tạo', async () => {
    renderScreen(<ImportPanel />, { path: '/tasks/new' })
    const row = (await screen.findByText('NH-101')).closest('tr')
    expect(within(row).getByText('T2_02_CO-LOI_3-dung-5-sai.xlsx')).toBeTruthy()
    expect([...row.querySelectorAll('td.num')].map((td) => td.textContent)).toEqual(['17:38', '8', '3', '5', '3'])
  })
})
