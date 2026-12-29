// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'
import floors from '../../../test/fixtures/floors.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)

const { ChargingPage } = await import('./ChargingPage')

const robot = (id, displayState, battery) => ({
  id, displayState, battery, typeName: 'Xe vật tư', floor: 'F2', color: 'var(--r-sup)', home: 'F2-CS-ST', homeName: 'Sạc · Kho vật tư',
  station: displayState === 'charging' ? 'F2-CS-ST' : null, stateLabel: '', stateTone: 'muted', isConnected: true, waitingForPort: false,
})
const station = (used, queued) => ({
  items: [{ code: 'F2-CS-ST', name: 'Sạc · Kho vật tư', floor: 'F2', kind: 'CHARGER', status: 'OPERATIONAL', ports: 1, used, free: 1 - used, charging: [], queued: queued.map((id) => ({ robot: id, battery: 60, since: '09:00' })) }],
})
const kpi = (label) => screen.getByText(label).closest('.kpi').textContent
const row = (id) => screen.getAllByText(id).map((el) => el.closest('tr')).find(Boolean)

beforeEach(() => {
  fakeApi.reset()
  fakeApi.on('GET', '/floors', floors).on('GET', '/config', { lowBat: 20 })
})

it('trạm hết cổng: robot tới sau được đếm là chờ cổng, thời gian sạc tính tới 95% theo mức sạc thật', async () => {
  fakeApi.on('GET', /^\/charging-stations/, station(1, ['SUP-04']))
  renderScreen(<ChargingPage />, { robots: [robot('SUP-01', 'charging', 60), robot('SUP-04', 'charging', 50)] })
  expect(await screen.findByText('1/1 cổng')).toBeTruthy()
  expect(kpi('Chờ cổng sạc')).toMatch('1SUP-04')
  expect(kpi('Trạm đã đầy')).toMatch('robot tới sau chờ ở trạm nhà')
  expect(within(row('SUP-04')).getByText('chờ cổng')).toBeTruthy()
  expect(screen.getByText('~35 s')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Hướng dẫn' }))
  expect(screen.getByText(/Robot luôn sạc ở trạm nhà của mình và tự sạc tới 95%/)).toBeTruthy()
})

it('trạm còn cổng: robot trong hàng là đang trên đường tới', async () => {
  fakeApi.on('GET', /^\/charging-stations/, station(0, ['SUP-01']))
  renderScreen(<ChargingPage />, { robots: [robot('SUP-01', 'returning', 18)] })
  expect(await screen.findByText('tới Sạc · Kho vật tư')).toBeTruthy()
  expect(kpi('Chờ cổng sạc')).toMatch('không có')
})
