import { call, put, select, takeLatest } from 'redux-saga/effects'
import { authActions } from './authSlice'
import { authService } from './authService'
import { tokenStore } from '../../services/api/tokenStore'
import { resourceActions } from '../../store/resources'
import { notify } from '../../utils/notify'

function* boot() {
  if (!tokenStore.get()) return yield put(authActions.loggedOut())
  try {
    const me = yield call(authService.me)
    if (me.mustChangePassword) throw new Error('Cần đăng nhập lại để đổi mật khẩu')
    yield put(authActions.loginSucceeded({ user: me.user, passwordRules: me.passwordRules }))
  } catch {
    tokenStore.set(null)
    yield put(authActions.loggedOut())
  }
}

function* login({ payload: { username, password } }) {
  if (!username.trim() || !password) return yield put(authActions.authFailed('Nhập tên đăng nhập và mật khẩu'))
  try {
    const res = yield call(authService.login, username.trim(), password)
    tokenStore.set(res.accessToken, res.refreshToken)
    const rules = (yield call(authService.passwordRules)).rules
    if (res.mustChangePassword) {
      yield put(authActions.firstPasswordRequired({ user: res.user, reason: res.firstLoginReason, tempPassword: password, passwordRules: rules }))
    } else {
      yield put(authActions.loginSucceeded({ user: res.user, passwordRules: rules }))
    }
  } catch (err) {
    yield put(authActions.authFailed(err.message))
  }
}

function* firstPassword({ payload: { newPassword, confirm } }) {
  if (newPassword !== confirm) return yield put(authActions.authFailed('Hai lần nhập mật khẩu mới không giống nhau'))
  const { tempPassword, passwordRules } = yield select((s) => s.auth)
  try {
    const res = yield call(authService.changePassword, tempPassword, newPassword)
    tokenStore.set(res.accessToken, res.refreshToken)
    yield put(authActions.loginSucceeded({ user: res.user, passwordRules }))
    notify('Đã đặt mật khẩu mới')
  } catch (err) {
    yield put(authActions.authFailed(err.message))
  }
}

function* logout() {
  try {
    if (tokenStore.get()) yield call(authService.logout)
  } catch {
    // phiên đã hết hạn thì coi như đã đăng xuất
  }
  tokenStore.set(null)
  yield put(resourceActions.cleared())
  yield put(authActions.loggedOut())
}

export default function* authSaga() {
  yield takeLatest(authActions.bootRequested.type, boot)
  yield takeLatest(authActions.loginRequested.type, login)
  yield takeLatest(authActions.firstPasswordSubmitted.type, firstPassword)
  yield takeLatest(authActions.logoutRequested.type, logout)
}
