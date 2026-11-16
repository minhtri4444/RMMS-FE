import { useEffect, useReducer, useState } from 'react'
import { getEngine, loadEngine, onSimChange } from './engine'

/**
 * Cho màn hình đọc thẳng dữ liệu mô phỏng (sim.S, sim.robot()…) và vẽ lại khi dữ liệu đổi hoặc mỗi `ms`.
 * Thao tác của người dùng đi qua thuộc tính data-act / data-chg trên nút và ô nhập: bộ điều khiển trong lõi
 * mô phỏng bắt sự kiện, đổi dữ liệu rồi báo lại để React vẽ lại.
 * Khi có backend: thay hook này bằng useResource/useCommand như các màn Hàng chờ, Điều phối.
 */
export function useSim(screen, ms = 1200) {
  const [sim, setSim] = useState(getEngine)
  const [, bump] = useReducer((x) => x + 1, 0)

  useEffect(() => {
    let active = true
    loadEngine().then((m) => {
      if (!active) return
      m.S.route = screen
      setSim(m)
    })
    const off = onSimChange(bump)
    const timer = setInterval(bump, ms)
    return () => {
      active = false
      off()
      clearInterval(timer)
      const m = getEngine()
      if (m?.isModalOpen()) m.closeModal()
    }
  }, [screen, ms])

  return sim
}
