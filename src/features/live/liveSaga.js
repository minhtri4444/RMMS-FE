import { eventChannel } from 'redux-saga'
import { call, cancel, fork, put, select, take } from 'redux-saga/effects'
import { connectRealtime } from '../../services/realtime/realtimeClient'
import { authActions, selectRole } from '../auth/authSlice'
import { liveActions } from './liveSlice'
import { liveService } from './liveService'
import { resourceActions } from '../../store/resources'
import { notify } from '../../utils/notify'
import { SCREENS } from '../../constants/navigation'

// Thông báo dẫn tới một màn hình thì chỉ hiện cho vai trò mở được màn đó (kế hoạch mới: chỉ Operator).
function* showToast({ message, kind, screen: code }) {
  const screen = Object.values(SCREENS).find((s) => s.code === code)
  if (screen && !screen.roles.includes(yield select(selectRole))) return
  yield call(notify, message, kind, screen?.path || null)
}

function realtimeChannel() {
  return eventChannel((emit) => {
    let off = () => {}
    let closed = false
    connectRealtime((type, payload) => emit({ type, payload })).then((unsubscribe) => {
      if (closed) unsubscribe()
      else off = unsubscribe
    })
    return () => {
      closed = true
      off()
    }
  })
}

function* listen() {
  const channel = yield call(realtimeChannel)
  try {
    yield put(liveActions.connected())
    // ảnh chụp đầu tiên, sau đó nhận cập nhật qua kênh realtime
    try {
      yield put(liveActions.robotsUpdated(yield call(liveService.robots)))
    } catch {
      // chưa lấy được thì chờ tin realtime đầu tiên
    }
    while (true) {
      const { type, payload } = yield take(channel)
      if (type === 'robots') yield put(liveActions.robotsUpdated(payload))
      else if (type === 'clock') yield put(liveActions.clockUpdated(payload))
      else if (type === 'invalidate') yield put(resourceActions.invalidated({ tags: payload.keys }))
      else if (type === 'toast') yield call(showToast, payload)
    }
  } finally {
    channel.close()
    yield put(liveActions.disconnected())
  }
}

// Mở kênh realtime khi đã đăng nhập, đóng khi đăng xuất
export default function* liveSaga() {
  while (true) {
    yield take(authActions.loginSucceeded.type)
    const task = yield fork(listen)
    yield take(authActions.loggedOut.type)
    yield cancel(task)
  }
}
