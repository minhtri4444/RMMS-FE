// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi } from '../../../test/fakeApi'
import { renderScreen, USERS } from '../../../test/renderScreen'
import history from '../../../test/fixtures/plans-history.json'
import floors from '../../../test/fixtures/floors.json'
import { dayBack } from '../../../utils/days'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
vi.mock('../../../utils/notify', () => ({ notify: vi.fn(), setNotifyNavigator: vi.fn() }))

const { DispatchHistoryPage } = await import('./DispatchHistoryPage')
const { OperationsReportPage } = await import('./OperationsReportPage')
const { RobotPerformancePage } = await import('./RobotPerformancePage')
const { DashboardPage } = await import('./DashboardPage')

const show = (ui, options) => renderScreen(ui, { user: USERS.supervisor, ...options })
const kpi = (label) => screen.getAllByText(label).find((el) => el.closest('.kpi')).closest('.kpi').textContent
const [batch] = history.items

beforeEach(() => {
  fakeApi.reset()
  fakeApi.on('GET', '/floors', floors)
})

describe('Màn của Supervisor', () => {
  it('Lịch sử điều phối: cộng thời gian của các lô, lô cũ chưa có thời gian thì không tính', async () => {
    fakeApi
      .on('GET', '/plans?pageSize=100', {
        items: [
          { ...batch, id: 'L-102', duration: 300, baseDuration: 400 },
          { ...batch, id: 'L-101', duration: 300, baseDuration: 350 },
          { ...batch, id: 'L-100', duration: null, baseDuration: null },
        ],
      })
      .on('GET', '/plans/L-102', { batch, tasks: [] })
    show(<DispatchHistoryPage />)
    await screen.findByRole('heading', { name: 'L-102' })
    expect(kpi('Xong sớm hơn xếp tuần tự')).toMatch('20%')
    expect(kpi('Xong sớm hơn xếp tuần tự')).toMatch('sớm hơn 2 phút 30 giây trên 2 lô')
    expect(screen.getByText('Xong trong').nextElementSibling.textContent).toBe('5 phút · sớm hơn 1 phút 40 giây xếp tuần tự')
  })

  it('Báo cáo vận hành: so giờ xong, không báo "tiết kiệm" theo mét', async () => {
    const plans = { duration: 291, baseDuration: 424, saving: 1 - 291 / 424, late: 0, baseLate: 6.5, distance: 248, baseDistance: 175 }
    const day = { date: '2026-12-28', label: '28/12', dow: 'T2', today: true, sample: false, tasks: 5, bat: 1, fb: 0, adj: 0, plans }
    const count = { tasks: 5, deliv: 5, bat: 1, fb: 0, adj: 0, adjB: 0, fbRate: 0, adjRate: 0, completion: 1, avgMin: 4, dl: 1, late: 0, ontime: 1, incN: 0, incOpen: 0 }
    fakeApi.on('GET', /^\/reports\/operations\?/, {
      days: [day],
      sampleDays: 0,
      totals: { ...count, plans },
      causes: [{ key: 'TRANSIT', label: 'Đường giao dài', hint: '', count: 0 }],
      departments: [],
      incidents: { op: 0, auto: 0, avgOp: null, maxOp: null, byOperator: [], byType: [] },
    })
    show(<OperationsReportPage />)
    const saving = (await screen.findByText('Xong sớm hơn xếp tuần tự')).closest('.mini')
    expect(saving.textContent).toMatch('31%Sớm hơn 2 phút 13 giây')
    expect(screen.queryByText(/Tiết kiệm/)).toBeNull()
    expect(screen.getByText(/Quãng đường của các lô 248 m, xếp tuần tự 175 m/)).toBeTruthy()

    // xem riêng hôm nay của một tầng
    await userEvent.click(screen.getByRole('button', { name: 'Hôm nay' }))
    await userEvent.click(within(screen.getByRole('group', { name: 'Tầng' })).getByRole('button', { name: 'F3' }))
    await waitFor(() => expect(fakeApi.calls.at(-1).url).toBe(`/reports/operations?from=${dayBack(0)}&to=${dayBack(0)}&floor=F3`))
  })

  it('Hiệu suất robot: đơn người giao tay ghi riêng, không cộng vào phần robot giao', async () => {
    const work = { done: 2, byHuman: 1, failed: 1, dlN: 1, lateN: 0, completion: 0.5, ontime: 1, avail: 1 }
    fakeApi.on('GET', '/reports/robot-performance?floor=all', {
      robots: [{ id: 'MED-01', type: 'MED_CART', typeName: 'Xe thuốc', floor: 'F2', score: 80, ...work, dist: 300, trips: 2, incs: 1, incsOpen: 0 }],
      fleet: { score: 80, scoredN: 1, count: 1, ...work },
      retired: 0,
    })
    show(<RobotPerformancePage />)
    const row = (await screen.findByText('MED-01')).closest('tr')
    expect(within(row).getByText('2/4 · 1 giao tay')).toBeTruthy()
    expect(kpi('Hoàn thành')).toMatch('2 robot giao · 1 người giao tay · 1 lỗi')
  })

  const overview = {
    kpi: { total: 0, done: 0, failed: 0, run: 0, queue: 0, dlN: 0, lateN: 0, ontime: null },
    incidents: [],
    incidentsToday: 0,
    overdue: [],
    lowBat: 20,
    series: [{ key: 'MEDICINE_DELIVERY', name: 'Giao thuốc', color: 'var(--accent)' }],
    byHour: [{ h: 8, v: [0] }],
    nowHour: 8,
    jobs: {},
  }

  it('Tổng quan: đúng hạn dưới mục tiêu hoặc có đơn thất bại thì không nói "vận hành ổn định"', async () => {
    fakeApi.on('GET', '/dashboard/overview', { ...overview, kpi: { ...overview.kpi, total: 8, done: 7, failed: 1, dlN: 7, lateN: 2, ontime: 5 / 7 } })
    const first = show(<DashboardPage />)
    expect(await screen.findByText('Đúng hạn 71%, dưới mục tiêu 90%')).toBeTruthy()
    expect(screen.getByText('· 2 trong 7 đơn có hạn giao trễ')).toBeTruthy()
    expect(screen.getByText('1 đơn hôm nay giao không thành công')).toBeTruthy()
    expect(screen.queryByText(/vận hành ổn định/)).toBeNull()
    first.unmount()

    fakeApi.on('GET', '/dashboard/overview', { ...overview, kpi: { ...overview.kpi, total: 7, done: 7, dlN: 7, lateN: 0, ontime: 1 } })
    show(<DashboardPage />)
    expect(await screen.findByText(/vận hành ổn định/)).toBeTruthy()
  })

  it('Tổng quan: robot vừa đăng ký, chưa nối lần nào thì đếm là chờ kết nối', async () => {
    const robot = (id, displayState) => ({ id, displayState, typeName: 'Xe thuốc', floor: 'F4', color: 'var(--r-med)', stateLabel: '', stateTone: 'muted', isConnected: displayState === 'idle', battery: 100 })
    fakeApi.on('GET', '/dashboard/overview', overview)
    show(<DashboardPage />, { robots: [robot('MED-01', 'idle'), robot('MED-04', 'waiting'), robot('SUP-04', 'waiting')] })
    const bar = (await screen.findByText('Chờ kết nối')).parentElement
    expect(bar.textContent).toMatch(/Chờ kết nối\D*2/)
    expect(screen.getByText('Sẵn sàng').parentElement.textContent).toMatch(/Sẵn sàng\D*1/)
    expect(screen.getAllByText('Chưa nối lần nào')).toHaveLength(2)
  })
})
