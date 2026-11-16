import { combineReducers } from '@reduxjs/toolkit'
import authReducer from '../features/auth/authSlice'
import liveReducer from '../features/live/liveSlice'
import resourcesReducer from './resources'

const rootReducer = combineReducers({
  auth: authReducer,
  live: liveReducer,
  resources: resourcesReducer,
})

export default rootReducer
