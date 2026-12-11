import { useEffect, useState } from 'react'
import { USE_MOCK } from '../../../services/api/apiClient'
import { BrandLogo } from '../../../components/ui/BrandLogo'
import floorF2 from '../../../assets/login-f2.svg?raw'

// Bản đồ tầng 2 với robot đang chạy, lấy từ mô phỏng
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
  if (!html) return null
  return <div className="login-art-frame" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}

// Backend thật: ảnh tĩnh tầng 2 (src/assets/login-f2.svg), không nạp mô phỏng
const StaticFloorArt = () => <div className="login-art-frame" aria-hidden="true" dangerouslySetInnerHTML={{ __html: floorF2 }} />

// Khung chung của ba màn chưa đăng nhập: bên trái giới thiệu, bên phải là form
export function AuthLayout({ title, children }) {
  return (
    <div className="login">
      <div className="login-art">
        <div>
          <div className="login-brand">
            <BrandLogo size={44} />
            <div>
              <b>RMMS</b>
              <span>Hospital Robotics Platform</span>
            </div>
          </div>
          <h1 style={{ marginTop: 18 }}>Điều phối đội robot bệnh viện</h1>
          <p>Ghép đơn tối ưu bằng AI, theo dõi hành trình thời gian thực và xử lý sự cố tập trung.</p>
        </div>
        {USE_MOCK ? <LiveFloorArt /> : <StaticFloorArt />}
      </div>
      <div className="login-form">
        <div className="card">
          <h2 style={{ fontSize: 21 }}>{title}</h2>
          {children}
        </div>
      </div>
    </div>
  )
}
