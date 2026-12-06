import { useEffect, useState } from 'react'
import { USE_MOCK } from '../../../services/api/apiClient'
import floorF2 from '../../../assets/login-f2.svg?raw'

// Bản đồ tầng 2 với robot đang chạy, lấy từ mô phỏng (giống màn đăng nhập của prototype)
function LiveFloorArt() {
  const [html, setHtml] = useState('')
  useEffect(() => {
    let timer = null
    let active = true
    import('../../../sim/engine')
      .then((m) => m.loadEngine())
      .then((sim) => {
        if (!active) return
        const draw = () => setHtml(sim.mapSVG('F2').replace('fill="var(--surface)"', 'fill="transparent"'))
        draw()
        timer = setInterval(draw, 300)
      })
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])
  return <div style={{ opacity: 0.9 }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}

// Backend thật: ảnh tĩnh tầng 2 (src/assets/login-f2.svg, chụp một lần từ mapSVG('F2') của mock), không nạp mô phỏng
const StaticFloorArt = () => <div style={{ opacity: 0.9 }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: floorF2 }} />

// Khung chung của ba màn chưa đăng nhập: bên trái giới thiệu, bên phải là form
export function AuthLayout({ title, children }) {
  return (
    <div className="login">
      <div className="login-art">
        <div>
          <div className="mono" style={{ opacity: 0.7, letterSpacing: '.1em' }}>
            FA26SE205 · GFA26SE191
          </div>
          <h1 style={{ marginTop: 14 }}>Điều phối đội robot chở hàng trong bệnh viện</h1>
          <p style={{ marginTop: 12 }}>
            Nhập nhiệm vụ theo lô, AI ghép đơn và xếp lộ trình, theo dõi robot thời gian thực, xử lý sự cố mà không mất nhiệm vụ.
          </p>
        </div>
        {USE_MOCK ? <LiveFloorArt /> : <StaticFloorArt />}
      </div>
      <div className="login-form">
        <div className="card">
          <h2 style={{ fontSize: 20 }}>{title}</h2>
          {children}
        </div>
      </div>
    </div>
  )
}
