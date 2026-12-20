// Dựng một màn hình giống lúc chạy thật: store Redux + saga resource/command thật, router trong bộ nhớ.
// Chỉ lớp gọi API là giả (fakeApi). Mỗi test có store riêng, không dính dữ liệu của test trước.
/* eslint-disable react-refresh/only-export-components -- file chỉ dùng trong test, không qua Vite HMR */
import { useEffect } from 'react'
import { afterEach } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { configureStore } from '@reduxjs/toolkit'
import createSagaMiddleware from 'redux-saga'
import { all, fork } from 'redux-saga/effects'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import rootReducer from '../store/rootReducer'
import { resourceSaga } from '../store/resources'
import { commandSaga } from '../store/commands'
import '../store/rootSaga' // nạp khai báo resource + lệnh của mọi feature

afterEach(cleanup)

export const USERS = {
  operatorF2: { id: 'u-op1', username: 'Operator1', fullName: 'Trần Thị Mai', role: 'OPERATOR', floor: 'F2' },
  supervisor: { id: 'u-sup1', username: 'Supervisor1', fullName: 'Lê Văn Hùng', role: 'SUPERVISOR', floor: null },
}

// Ghi lại đường dẫn hiện tại để test kiểm điều hướng (ví dụ phát lệnh xong chuyển sang /live)
function LocationProbe({ locationRef }) {
  const location = useLocation()
  useEffect(() => {
    locationRef.current = location
  }, [location, locationRef])
  return null
}

/**
 * @param ui          phần tử cần dựng, ví dụ <DispatchPage />
 * @param user        người đang đăng nhập (USERS.operatorF2 …)
 * @param path        đường dẫn ban đầu
 * @param robots      danh sách robot realtime (state.live.robots)
 * @param sagas       saga thêm của feature cần thử (ví dụ authSaga cho màn đăng nhập)
 * @returns kết quả render + store + location (location.current.pathname sau khi điều hướng)
 */
export function renderScreen(ui, { user = USERS.operatorF2, path = '/', robots = [], sagas = [] } = {}) {
  const saga = createSagaMiddleware()
  const store = configureStore({
    reducer: rootReducer,
    preloadedState: {
      auth: { ...rootReducer(undefined, { type: '@@init' }).auth, status: user ? 'authed' : 'guest', user },
      live: { robots, humans: [], clock: { time: '08:00:00', frozen: false, speed: 1 }, connected: true },
    },
    middleware: (d) => d({ thunk: false, serializableCheck: false, immutableCheck: false }).concat(saga),
  })
  saga.run(function* root() {
    yield all([fork(resourceSaga), fork(commandSaga), ...sagas.map((x) => fork(x))])
  })
  const location = { current: null }
  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={ui} />
        </Routes>
        <LocationProbe locationRef={location} />
      </MemoryRouter>
    </Provider>,
  )
  return { ...view, store, location }
}
