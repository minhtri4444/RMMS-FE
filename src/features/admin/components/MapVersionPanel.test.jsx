// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi, fail } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'
import map from '../../../test/fixtures/map-F2.json'
import floors from '../../../test/fixtures/floors.json'
import versions from '../../../test/fixtures/map-versions-F2.json'
import uploadOk from '../../../test/fixtures/map-upload-ok.json'
import uploadBad from '../../../test/fixtures/map-upload-bad.json'
import publishBlocked from '../../../test/fixtures/map-publish-blocked.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../../../utils/notify', () => ({ notify, setNotifyNavigator: vi.fn() }))

const { MapVersionPanel } = await import('./MapVersionPanel')

const ADMIN = { id: 'u-admin', username: 'Admin12345', fullName: 'Nguyễn Quốc Bảo', role: 'ADMIN', floor: null }
const floor = floors.items.find((f) => f.code === 'F2')
const onlyPublished = { items: versions.items.filter((v) => v.status === 'PUBLISHED') }

// Admin → Tầng & bản đồ → "Bản đồ dẫn đường": tải file JSON lên thành bản nháp, rồi phát hành.
// Phản hồi lấy từ backend thật: file hỏng → 400; bản nháp dời Phòng thuốc → phát hành bị chặn 409.
const show = ({ admin = true, deny = vi.fn(), mode = 'NORMAL' } = {}) => {
  renderScreen(<MapVersionPanel floor={{ ...floor, mode }} map={map} admin={admin} deny={deny} />, { user: ADMIN, path: '/admin/floors' })
  return deny
}
const upload = (name, text) => userEvent.upload(document.getElementById('navIn-F2'), new File([text], name, { type: 'application/json' }))

beforeEach(() => {
  fakeApi.reset()
  notify.mockClear()
  fakeApi.on('GET', '/floors/F2/map-versions', onlyPublished)
})

describe('MapVersionPanel', () => {
  it('tóm tắt bản đồ đang dùng: số điểm, số đoạn, trạng thái tầng', async () => {
    show()
    expect(screen.getByText(`bản ${map.version} · ${map.nodes.length} điểm · ${map.edges.length} đoạn`)).toBeTruthy()
    expect(screen.getByText('Hoạt động')).toBeTruthy()
    expect(await screen.findByText('Đang dùng')).toBeTruthy()
  })

  it('tải file hợp lệ: tạo bản nháp, báo số điểm/đoạn, danh sách có nút Phát hành', async () => {
    let list = onlyPublished
    fakeApi.on('GET', '/floors/F2/map-versions', () => list).on('POST', '/floors/F2/map-versions', () => {
      list = versions
      return uploadOk
    })
    show()
    await upload('ban-do-F2.json', '{}')
    expect(await screen.findByText(/Đã tạo bản nháp 2: 44 điểm, 44 đoạn/)).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Phát hành' })).toBeTruthy()
  })

  it('file có đoạn nối tới điểm không tồn tại: liệt kê lỗi, không tạo bản nháp', async () => {
    fakeApi.on('POST', '/floors/F2/map-versions', fail(uploadBad.type, uploadBad.detail, 400, uploadBad))
    show()
    await upload('hong.json', '{}')
    const box = (await screen.findByText('File chưa dùng được:')).parentElement
    expect(within(box).getByText('Đoạn F2-PHARM → KHONG-CO trỏ tới điểm không có.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Phát hành' })).toBeNull()
  })

  it('phát hành bản nháp lệch world Webots: báo lỗi đỏ đúng câu backend, bản đang dùng giữ nguyên', async () => {
    fakeApi
      .on('GET', '/floors/F2/map-versions', versions)
      .on('POST', '/floors/F2/map-versions/2/publish', fail(publishBlocked.type, publishBlocked.detail, 409, publishBlocked))
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Phát hành' }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith(publishBlocked.detail, 'crit'))
    expect(screen.getByText('Đang dùng')).toBeTruthy()
  })

  it('phát hành được: báo thành công và tải lại danh sách bản', async () => {
    fakeApi.on('GET', '/floors/F2/map-versions', versions).on('POST', '/floors/F2/map-versions/2/publish', { version: 2 })
    fakeApi.on('GET', '/floors', floors).on('GET', '/floors/F2/map', map)
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Phát hành' }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Đã phát hành bản đồ F2 bản 2'))
    await waitFor(() => expect(fakeApi.called('GET', '/floors/F2/map-versions').length).toBeGreaterThan(1))
  })

  it('tầng đang chạy: nói trước phải bảo trì, bấm Phát hành thì hiện đúng lý do backend trả về', async () => {
    const reason = 'Tầng đang có 1 chuyến chạy nên chưa phát hành được. Bấm “Bảo trì tầng”, chờ các chuyến này xong rồi phát hành.'
    fakeApi.on('GET', '/floors/F2/map-versions', versions).on('POST', '/floors/F2/map-versions/2/publish', fail('MAP_NEEDS_MAINTENANCE', reason, 409))
    show()
    expect(await screen.findByText(/Muốn phát hành bản nháp: bấm “Bảo trì tầng”/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Phát hành' }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith(reason, 'crit'))
    expect(screen.getByText('Đang dùng')).toBeTruthy()
  })

  it('đang chờ chuyến cuối: báo chưa phát hành được; đã bảo trì thì hết nhắc và phát hành xong nhắc tắt bảo trì', async () => {
    fakeApi.on('GET', '/floors/F2/map-versions', versions).on('POST', '/floors/F2/map-versions/2/publish', { version: 2 })
    fakeApi.on('GET', '/floors', floors).on('GET', '/floors/F2/map', map)
    show({ mode: 'DRAINING' })
    expect(await screen.findByText(/Đang chờ các chuyến chạy xong/)).toBeTruthy()
    cleanup()
    show({ mode: 'MAINTENANCE' })
    await userEvent.click(await screen.findByRole('button', { name: 'Phát hành' }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Đã phát hành bản đồ F2 bản 2. Tầng còn đang bảo trì, bấm “Tắt bảo trì” để chạy lại'))
    expect(screen.queryByText(/Muốn phát hành bản nháp|Đang chờ các chuyến/)).toBeNull()
  })

  it('không phải Admin: bấm bảo trì tầng bị chặn ngay, không gọi máy chủ', async () => {
    const deny = show({ admin: false })
    await userEvent.click(screen.getByRole('button', { name: 'Bảo trì tầng' }))
    expect(deny).toHaveBeenCalled()
    expect(fakeApi.calls).toHaveLength(0)
  })
})
