import { configureStore } from '@reduxjs/toolkit'
import createSagaMiddleware from 'redux-saga'
import rootReducer from './rootReducer'
import rootSaga from './rootSaga'
import { setUnauthorizedHandler } from '../services/api/apiClient'
import { authActions } from '../features/auth/authSlice'

const sagaMiddleware = createSagaMiddleware()

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      thunk: false,
      serializableCheck: false,
    }).concat(sagaMiddleware),
})

sagaMiddleware.run(rootSaga)

// token hết hạn giữa chừng: quay về màn đăng nhập
setUnauthorizedHandler(() => {
  if (store.getState().auth.status === 'authed') store.dispatch(authActions.logoutRequested())
})

store.dispatch(authActions.bootRequested())

export default store
