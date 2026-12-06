import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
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

// Tầng chưa có bản đồ phát hành: khung trống như mapSVG() của engine với tầng không có vị trí
const emptyMap = (f) => ({ floor: { code: f.code, name: f.name }, viewBox: [1000, 440], corridorY: 220, locations: [], background: null })

function FloorCard({ floor, admin, onEdit, onDelete }) {
  const run = useCommand()
  const navigate = useNavigate()
  const res = useResource('floors.map', { floor: floor.code })
  const map = res.data
  const u = floor.usage || { locations: 0, robots: 0, openTasks: 0, schedules: 0 }

  const uploadBackground = (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!admin) return denyAdmin()
    if (!/^image\//.test(file.type)) return notify('Chỉ nhận file ảnh (PNG, JPG, SVG)', 'crit')
    if (file.size > 2 * 1024 * 1024) return notify('Ảnh lớn hơn 2 MB. Hãy giảm kích thước rồi tải lại.', 'crit')
    const rd = new FileReader()
    rd.onload = () => run('floors.background', { code: floor.code, background: rd.result }).catch(() => {})
    rd.readAsDataURL(file)
  }

  return (
    <div className="card">
      <div className="trip-h">
        <div>
          <h2 style={{ margin: 0 }}>
            {floor.name} <span className="mono muted">{floor.code}</span>
          </h2>
          {floor.description && <div className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>{floor.description}</div>}
        </div>
        <div className="t-act">
          <button type="button" className="btn sm" onClick={() => (admin ? onEdit(floor) : denyAdmin())}>
            Đổi tên / sửa
          </button>
        </div>
      </div>
      <div className="rd-grid" style={{ margin: '12px 0' }}>
        {[
          [u.locations, 'vị trí'],
          [u.robots, 'robot'],
          [u.openTasks, 'nhiệm vụ đang mở'],
          [u.schedules, 'lịch định kỳ'],
        ].map(([n, label]) => (
          <div key={label} className="mini">
            <b>{n}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="map-wrap">
        <FloorMap map={map || emptyMap(floor)} live={false} />
      </div>
      <div className="actions" style={{ marginTop: 10 }}>
        <button type="button" className="btn sm" onClick={() => navigate(`${SCREENS.locations.path}?floor=${floor.code}`)}>
          Sửa vị trí →
        </button>
        <label className="btn sm" htmlFor={`mapIn-${floor.code}`}>
          {floor.hasBackground ? 'Thay ảnh nền' : 'Tải ảnh nền'}
        </label>
        <input id={`mapIn-${floor.code}`} type="file" accept="image/*" hidden onChange={uploadBackground} />
        {floor.hasBackground && (
          <button type="button" className="btn sm" onClick={() => (admin ? run('floors.background', { code: floor.code, background: '' }).catch(() => {}) : denyAdmin())}>
            Gỡ ảnh nền
          </button>
        )}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn sm danger" onClick={() => (admin ? onDelete(floor) : denyAdmin())}>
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
  // { kind: 'create' | 'edit' | 'delete', floor? }
  const [modal, setModal] = useState(null)
  const close = () => setModal(null)
  const list = floors.data?.items || []

  const blockersOf = (f) => {
    const u = f.usage || {}
    const bl = []
    if (list.length <= 1) bl.push('Đây là tầng duy nhất của bệnh viện')
    if (u.robots) bl.push(`Còn ${u.robots} robot gắn với tầng này. Xoá robot trước.`)
    if (u.openTasks) bl.push(`Còn ${u.openTasks} nhiệm vụ chưa xong trên tầng này`)
    return bl
  }

  return (
    <>
      <PageHeader
        screen="floors"
        actions={
          <button type="button" className="btn pri" onClick={() => (admin ? setModal({ kind: 'create' }) : denyAdmin())}>
            Thêm tầng
          </button>
        }
      >
        Mỗi tầng có một bản đồ riêng. Thêm tầng, đổi tên, thay hoặc gỡ ảnh nền, xoá tầng không còn dùng. Không cần sửa code (tiêu chí demo 1).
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
      <div className="note">
        Mã tầng gắn với mã vị trí và lịch sử nên không đổi được; tên hiển thị thì đổi tự do. Tầng chỉ xoá được khi không còn robot, nhiệm vụ đang mở hay lịch định kỳ.
      </div>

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
            Sẽ xoá bản đồ tầng và {modal.floor.usage?.locations ?? 0} vị trí
            {modal.floor.usage?.schedules ? `, cùng ${modal.floor.usage.schedules} lịch định kỳ của tầng` : ''}. Lịch sử nhiệm vụ cũ vẫn được giữ trong báo cáo.
          </p>
        </BlockedConfirm>
      )}
    </>
  )
}
