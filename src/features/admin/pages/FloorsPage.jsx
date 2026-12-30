import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Check, FileJson, Image, MapPin, Pencil, PlusCircle, Send, Trash2, Upload } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { notify } from '../../../utils/notify'
import { SCREENS } from '../../../constants/navigation'
import { ROLES } from '../../../constants/roles'
import { selectRole } from '../../auth/authSlice'
import { FloorMap } from '../../live/components/FloorMap'
import { BlockedConfirm, FloorModal } from '../components/AdminModals'
import { MapVersionPanel } from '../components/MapVersionPanel'

const denyAdmin = () => notify('Chỉ Administrator được thao tác này', 'crit')

// Ảnh mặt bằng phủ đúng khung tầng (widthM × heightM) trong viewBox 1000×440 (10 px = 1 m), vẽ gấp đôi cho nét.
const SCALE = 2
const fitToFloor = (dataUrl, [widthM, heightM]) =>
  new Promise((resolve, reject) => {
    const img = new window.Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = 1000 * SCALE
      c.height = 440 * SCALE
      const g = c.getContext('2d')
      g.fillStyle = '#fff'
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(img, 0, 0, widthM * 10 * SCALE, heightM * 10 * SCALE)
      const png = c.toDataURL('image/png')
      resolve({ url: png.length < 2.6e6 ? png : c.toDataURL('image/jpeg', 0.9), skew: img.width / img.height / (widthM / heightM) })
    }
    img.onerror = () => reject(new Error('Không đọc được ảnh'))
    img.src = dataUrl
  })
const emptyMap = (f) => ({ floor: { code: f.code, name: f.name }, viewBox: [1000, 440], corridorY: 220, locations: [], background: null })

// Trình hướng dẫn 4 bước dọc rộng rãi cho tầng mới (ẩn tự động khi đã phát hành + đặt tên vị trí)
function SetupSteps({ floor, map, admin, onBackground }) {
  const run = useCommand()
  const navigate = useNavigate()
  const versions = useResource('floors.mapVersions', { floor: floor.code }, { skip: !admin }).data?.items || []
  const draft = versions.find((v) => v.status === 'DRAFT')
  const published = !!map?.version
  const points = (map?.nodes || []).filter((n) => n.type === 'STOP' || n.type === 'CHARGER').length
  const named = map?.locations?.length || 0
  if (published && named > 0) return null

  const steps = [
    {
      done: versions.length > 0,
      title: 'Tải bản đồ dẫn đường (JSON)',
      text: 'Định nghĩa các điểm nút (node) và đoạn đường (edge) robot được phép đi.',
      act: (
        <label className="btn sm pri" htmlFor={`navIn-${floor.code}`}>
          <Upload size={14} />
          Chọn file JSON
        </label>
      ),
    },
    {
      done: published,
      title: 'Phát hành bản đồ',
      text: draft ? `Bản nháp ${draft.version} đã hợp lệ: ${draft.nodes} điểm · ${draft.edges} đoạn đường.` : 'Tự mở sau khi tải file JSON hợp lệ.',
      act: draft && (
        <button type="button" className="btn sm pri" onClick={() => run('maps.publish', { floor: floor.code, version: draft.version }).catch(() => {})}>
          <Send size={14} />
          Phát hành ngay
        </button>
      ),
    },
    {
      done: !!floor.hasBackground,
      optional: true,
      title: 'Gắn ảnh mặt bằng',
      text: 'PNG / JPG / SVG (≤ 2 MB) để người vận hành dễ quan sát phòng và hành lang.',
      act: published && (
        <button type="button" className="btn sm" onClick={onBackground}>
          <Image size={14} />
          {floor.hasBackground ? 'Đổi ảnh' : 'Chọn ảnh nền'}
        </button>
      ),
    },
    {
      done: named > 0,
      title: 'Đặt tên phòng & trạm sạc',
      text: published ? `Đã gán tên ${named}/${points} điểm trên bản đồ.` : 'Mở sau khi phát hành bản đồ.',
      act: published && (
        <button type="button" className="btn sm pri" onClick={() => navigate(`${SCREENS.locations.path}?floor=${floor.code}`)}>
          <MapPin size={14} />
          Mở Vị trí
          <ArrowRight size={13} />
        </button>
      ),
    },
  ]

  const doneCount = steps.filter((s) => s.done).length
  const pct = Math.round((doneCount / steps.length) * 100)
  const cur = steps.findIndex((s) => !s.done && !s.optional)

  return (
    <div className="setup-box">
      <div className="setup-head">
        <div>
          <b>Thiết lập tầng mới</b>
          <span className="muted">Hoàn thành lần lượt để đưa tầng vào vận hành</span>
        </div>
        <Chip tone={doneCount >= 3 ? 'ok' : 'accent'} plain>
          {doneCount}/{steps.length} bước
        </Chip>
      </div>
      <div className="progress" aria-hidden="true">
        <i style={{ width: `${pct}%` }} />
      </div>
      <ol className="setup-list">
        {steps.map((s, i) => {
          const isCur = i === cur
          const locked = !s.done && !s.act && !isCur
          return (
            <li key={s.title} className={['setup-row', s.done && 'done', isCur && 'cur', locked && 'locked'].filter(Boolean).join(' ')}>
              <span className="setup-num">{s.done ? <Check size={14} strokeWidth={2.5} /> : i + 1}</span>
              <div className="setup-info">
                <div className="setup-title">
                  <b>{s.title}</b>
                  {s.optional && !s.done && <Chip plain>Tuỳ chọn</Chip>}
                  {s.done && <Chip tone="ok" plain>Xong</Chip>}
                </div>
                <span className="muted">{s.text}</span>
              </div>
              {!s.done && s.act && <div className="setup-act">{s.act}</div>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function FloorCard({ floor, admin, onEdit, onDelete }) {
  const run = useCommand()
  const navigate = useNavigate()
  const res = useResource('floors.map', { floor: floor.code })
  const map = res.data
  const u = floor.usage || { locations: 0, robots: 0, openTasks: 0, schedules: 0 }
  const isSettingUp = !map?.version || (map?.locations?.length || 0) === 0

  const uploadBackground = (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!admin) return denyAdmin()
    if (!/^image\//.test(file.type)) return notify('Chỉ nhận file ảnh (PNG, JPG, SVG)', 'crit')
    if (file.size > 2 * 1024 * 1024) return notify('Ảnh lớn hơn 2 MB. Hãy giảm kích thước rồi tải lại.', 'crit')
    if (!map?.sizeM) return notify('Tải lên và phát hành file bản đồ (JSON) trước, rồi mới gắn ảnh nền cho khớp kích thước tầng', 'crit')
    const rd = new FileReader()
    rd.onload = async () => {
      try {
        const { url, skew } = await fitToFloor(rd.result, map.sizeM)
        if (Math.abs(skew - 1) > 0.03) notify(`Tỉ lệ ảnh không khớp kích thước tầng ${map.sizeM[0]} × ${map.sizeM[1]} m — ảnh bị kéo giãn, kiểm tra lại gói bàn giao`, 'crit')
        await run('floors.background', { code: floor.code, background: url })
      } catch {
        /* lỗi đã hiện thông báo */
      }
    }
    rd.readAsDataURL(file)
  }

  return (
    <div className={`card floor-card ${isSettingUp ? 'setup-card' : ''}`}>
      <div className="floor-head">
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0 }}>{floor.name}</h2>
            <span className="chip plain mono">{floor.code}</span>
            {isSettingUp && <Chip tone="warn" plain>Đang thiết lập</Chip>}
          </div>
          {floor.description && <div className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>{floor.description}</div>}
        </div>
        <button type="button" className="btn sm" onClick={() => (admin ? onEdit(floor) : denyAdmin())}>
          <Pencil size={13} />
          Sửa
        </button>
      </div>

      <div className="floor-stats">
        {[
          [u.locations, 'Vị trí'],
          [u.robots, 'Robot'],
          [u.openTasks, 'Đơn mở'],
          [u.schedules, 'Lịch'],
        ].map(([n, label]) => (
          <div key={label} className="floor-stat">
            <b>{n}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>

      {admin && <SetupSteps floor={floor} map={map} admin={admin} onBackground={() => document.getElementById(`mapIn-${floor.code}`)?.click()} />}

      <div className="map-wrap">
        {res.loading || map?.version || map?.locations?.length > 0 || map?.nodes?.length > 0 ? (
          <FloorMap map={map || emptyMap(floor)} live={false} />
        ) : (
          <div className="map-empty">
            <span className="map-empty-ic" aria-hidden="true">
              <FileJson size={24} />
            </span>
            <b>Chưa có bản đồ dẫn đường</b>
            <span className="muted">Tải file JSON ở bước 1 — các điểm nút (node) và đường đi (edge) sẽ hiển thị trực tiếp tại đây.</span>
          </div>
        )}
      </div>

      <div className="floor-foot">
        <div className="actions">
          <button type="button" className="btn sm pri" onClick={() => navigate(`${SCREENS.locations.path}?floor=${floor.code}`)}>
            <MapPin size={14} />
            Vị trí
          </button>
          <label className="btn sm" htmlFor={`mapIn-${floor.code}`} title="Ảnh mặt bằng tầng (PNG, JPG, SVG ≤ 2 MB)">
            <Image size={14} />
            {floor.hasBackground ? 'Thay ảnh nền' : 'Tải ảnh nền'}
          </label>
          <input id={`mapIn-${floor.code}`} type="file" accept="image/*" hidden onChange={uploadBackground} />
          {floor.hasBackground && (
            <button type="button" className="btn sm ghost" onClick={() => (admin ? run('floors.background', { code: floor.code, background: '' }).catch(() => {}) : denyAdmin())}>
              Gỡ ảnh nền
            </button>
          )}
        </div>
        <button type="button" className="btn sm danger" onClick={() => (admin ? onDelete(floor) : denyAdmin())}>
          <Trash2 size={13} />
          Xoá tầng
        </button>
      </div>

      <MapVersionPanel floor={floor} map={map} admin={admin} deny={denyAdmin} />
    </div>
  )
}

export function FloorsPage() {
  const run = useCommand()
  const admin = useSelector(selectRole) === ROLES.ADMIN
  const floors = useResource('floors')
  const [modal, setModal] = useState(null)
  const close = () => setModal(null)
  const list = floors.data?.items || []

  const blockersOf = (f) => {
    const u = f.usage || {}
    const bl = []
    if (list.length <= 1) bl.push('Đây là tầng duy nhất của bệnh viện')
    if (u.robots) bl.push(`Còn ${u.robots} robot gắn với tầng này. Ngừng dùng robot trước.`)
    if (u.openTasks) bl.push(`Còn ${u.openTasks} nhiệm vụ chưa xong trên tầng này`)
    return bl
  }

  return (
    <>
      <PageHeader
        screen="floors"
        actions={
          <button type="button" className="btn pri" onClick={() => (admin ? setModal({ kind: 'create' }) : denyAdmin())}>
            <PlusCircle size={15} />
            Thêm tầng
          </button>
        }
      >
        Quản lý tầng, ảnh nền, phiên bản bản đồ dẫn đường và chế độ bảo trì theo từng tầng.
      </PageHeader>
      <Resource state={floors}>
        {(data) => (
          <div className="grid g2 gwide">
            {data.items.map((f) => (
              <FloorCard key={f.code} floor={f} admin={admin} onEdit={(floor) => setModal({ kind: 'edit', floor })} onDelete={(floor) => setModal({ kind: 'delete', floor })} />
            ))}
          </div>
        )}
      </Resource>

      {(modal?.kind === 'create' || modal?.kind === 'edit') && <FloorModal floor={modal.floor} floors={list} onClose={close} />}
      {modal?.kind === 'delete' && (
        <BlockedConfirm
          title={`Xoá tầng ${modal.floor.name}?`}
          blockers={blockersOf(modal.floor)}
          confirmLabel="Xoá tầng"
          onClose={close}
          onConfirm={async () => {
            await run('floors.delete', { code: modal.floor.code }, { silent: true })
            close()
          }}
        >
          <p style={{ margin: 0 }}>
            Sẽ xoá bản đồ và {modal.floor.usage?.locations ?? 0} vị trí
            {modal.floor.usage?.schedules ? `, cùng ${modal.floor.usage.schedules} lịch định kỳ` : ''}. Lịch sử nhiệm vụ cũ vẫn được giữ.
          </p>
        </BlockedConfirm>
      )}
    </>
  )
}
