import { createSlice } from '@reduxjs/toolkit'

// Dữ liệu đẩy liên tục từ kênh realtime: vị trí robot và đồng hồ hệ thống
const liveSlice = createSlice({
  name: 'live',
  initialState: { robots: [], humans: [], clock: { time: '', frozen: false, speed: 1 }, connected: false },
  reducers: {
    connected: (state) => {
      state.connected = true
    },
    disconnected: () => ({ robots: [], humans: [], clock: { time: '', frozen: false, speed: 1 }, connected: false }),
    robotsUpdated: (state, { payload }) => {
      state.robots = payload.robots
      state.humans = payload.humans
    },
    clockUpdated: (state, { payload }) => {
      state.clock = payload
    },
  },
})

export const liveActions = liveSlice.actions
export const selectRobots = (s) => s.live.robots
export const selectHumans = (s) => s.live.humans
export const selectClock = (s) => s.live.clock
export default liveSlice.reducer
