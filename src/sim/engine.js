// Nạp lõi mô phỏng (src/legacy/engine.js) và nối nó với React: điều hướng + báo khi dữ liệu đổi.
import { loadMock } from '../services/api/apiClient'
import { pathOfLegacy } from '../constants/navigation'

let engine = null
let promise = null
let navigate = () => {}
const listeners = new Set()

export const setSimNavigator = (fn) => (navigate = fn)
export const getEngine = () => engine
export const onSimChange = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function loadEngine() {
  if (!promise) {
    promise = loadMock()
      .then(() => import('../legacy/engine'))
      .then((m) => {
        m.hooks.navigate = (screen) => {
          const path = pathOfLegacy(screen)
          if (path) navigate(screen === 'sc14' && m.S.selRobot ? `${path}?id=${encodeURIComponent(m.S.selRobot)}` : path)
        }
        m.hooks.changed = () => listeners.forEach((fn) => fn())
        engine = m
        return m
      })
  }
  return promise
}
