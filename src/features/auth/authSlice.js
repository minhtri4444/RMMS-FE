import { createSlice } from '@reduxjs/toolkit'

// status: checking (đang kiểm tra token cũ) | guest | firstPassword (phải đổi mật khẩu tạm) | authed
const initialState = {
  status: 'checking',
  user: null,
  loading: false,
  error: null,
  firstLoginReason: null, // NEW | RESET
  tempPassword: null, // chỉ giữ trong bộ nhớ để gọi đổi mật khẩu lần đầu
  passwordRules: [],
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    bootRequested: () => {},
    loginRequested: (state) => {
      state.loading = true
      state.error = null
    },
    loginSucceeded: (state, { payload }) => {
      Object.assign(state, { ...initialState, status: 'authed', user: payload.user, passwordRules: payload.passwordRules || state.passwordRules })
    },
    firstPasswordRequired: (state, { payload }) => {
      Object.assign(state, {
        status: 'firstPassword',
        loading: false,
        error: null,
        user: payload.user,
        firstLoginReason: payload.reason,
        tempPassword: payload.tempPassword,
        passwordRules: payload.passwordRules || [],
      })
    },
    firstPasswordSubmitted: (state) => {
      state.loading = true
      state.error = null
    },
    authFailed: (state, { payload }) => {
      state.loading = false
      state.error = payload
    },
    errorCleared: (state) => {
      state.error = null
    },
    logoutRequested: () => {},
    loggedOut: () => ({ ...initialState, status: 'guest' }),
  },
})

export const authActions = authSlice.actions
export const selectAuth = (s) => s.auth
export const selectUser = (s) => s.auth.user
export const selectRole = (s) => s.auth.user?.role || null
export default authSlice.reducer
