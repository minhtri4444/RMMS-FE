import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { notify } from '../../../utils/notify'
import { ROLES } from '../../../constants/roles'
import { SCREENS } from '../../../constants/navigation'
import { LOCATION_KIND, isStationKind } from '../../../constants/locations'
import { selectRole } from '../../auth/authSlice'
import { FloorMap, MapLegend } from '../../live/components/FloorMap'
import { BlockedConfirm, LocationModal } from '../components/AdminModals'

const denyAdmin = () => notify('Chỉ Administrator được thao tác này', 'crit')

export function LocationsPage() {
  const run = useCommand()
  const admin = useSelector(selectRole) === ROLES.ADMIN
  const [params, setParams] = useSearchParams()
  const floors = useResource('floors').data?.items || []
  const floor = floors.some((f) => f.code === params.get('floor')) ? params.get('floor') : floors[0]?.code
  const map = useResource('floors.map', { floor }, { skip: !floor })
  const locations = useResource('locations.admin')
  const robotTypes = useResource('robotTypes').data?.items || []
  // { kind: 'create' | 'edit' | 'delete', location?, place? }
  const [modal, setModal] = useState(null)
  const [selected, setSelected] = useState(null)
  const close = () => setModal(null)
  const all = locations.data?.items || []
  const L = all.filter((l) => l.floor === floor)

  // Điểm đặt tên được = điểm dừng + trạm sạc của bản đồ đang dùng (điểm rẽ WAYPOINT thì không).
  // Vị trí luôn nằm đúng toạ độ node (backend gắn vị trí vào node) → ghép node ↔ vị trí bằng toạ độ.
  const nodes = (map.data?.nodes || [])
    .filter((n) => n.type === 'STOP' || n.type === 'CHARGER')
    .map((n) => ({ ...n, location: L.find((l) => l.x != null && Math.hypot(l.x - n.x, l.y - n.y) < 1) }))
  const named = nodes.filter((n) => n.location).length
  const orphans = L.filter((l) => !nodes.some((n) => n.location === l))

  // Mã gợi ý = mã node (VD F4-S01); trùng thì thêm hậu tố.
  const codeFor = (node) => {
    let code = node.code
    for (let i = 2; all.some((l) => l.code === code); i++) code = `${node.code}-${i}`
    return code
  }
  const pickNode = (n) => {
    setSelected(n.code)
    if (!admin) return denyAdmin()
    if (n.location) setModal({ kind: 'edit', location: n.location })
    else setModal({ kind: 'create', place: { floor, node: n, code: codeFor(n) } })
  }

  return (
    <>
      <PageHeader
        screen="locations"
        actions={
          <>
            {floors.length > 1 && (
              <div className="tabs">
                {floors.map((f) => (
                  <button key={f.code} type="button" className={floor === f.code ? 'on' : ''} onClick={() => setParams({ floor: f.code })}>
                    {f.name}
                  </button>
                ))}
              </div>
            )}
          </>
        }
      >
        Các điểm dừng và trạm sạc đã có sẵn trong file bản đồ. Bấm vào một điểm để đặt tên và chọn loại (phòng thuốc, khoa nhận, trạm sạc…).
      </PageHeader>
      {floor && !map.loading && !nodes.length && (
        <div className="note warn" style={{ marginBottom: 12 }}>
          Tầng này chưa có bản đồ đang dùng. Sang <Link to={SCREENS.floors.path}>Tầng & bản đồ</Link> để tải file bản đồ (JSON) và phát hành trước.
        </div>
      )}
      {nodes.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 13 }}>
            <span>
              {named < nodes.length ? (
                <>
                  Còn <b>{nodes.length - named}</b> điểm chưa đặt tên — bấm vào chấm có dấu <b>+</b> trên bản đồ.
                </>
              ) : (
                <b>Đã đặt tên đủ các điểm của tầng.</b>
              )}
            </span>
            <span className="mono muted">
              {named}/{nodes.length}
            </span>
          </div>
          <div className="progress" style={{ marginTop: 8 }}>
            <i style={{ width: `${(100 * named) / nodes.length}%` }} />
          </div>
        </div>
      )}
      {map.data && (
        <>
          <div className="map-wrap">
            <FloorMap map={map.data} live={false} labels pick={nodes.length ? { nodes, selected, onPick: pickNode } : undefined} />
          </div>
          <MapLegend robotTypes={robotTypes} live={false} />
        </>
      )}
      <Resource state={locations}>
        {() => {
          return (
            <div className="card tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Điểm</th>
                    <th>Tên</th>
                    <th>Loại</th>
                    <th>Đang được dùng</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {nodes
                    .filter((n) => !n.location)
                    .map((n) => (
                      <tr key={n.code} className={selected === n.code ? 'sel' : undefined} onMouseEnter={() => setSelected(n.code)}>
                        <td className="mono">{n.code}</td>
                        <td className="muted">Chưa đặt tên</td>
                        <td className="muted">{n.type === 'CHARGER' ? 'Điểm trạm sạc' : 'Điểm dừng'}</td>
                        <td className="muted">—</td>
                        <td>
                          <div className="t-act">
                            <button type="button" className="btn sm pri" onClick={() => pickNode(n)}>
                              <Plus size={13} />
                              Đặt tên
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {[...nodes.filter((n) => n.location).map((n) => [n.code, n.location]), ...orphans.map((l) => [null, l])].map(([node, l]) => {
                    const use = l.usedBy || []
                    return (
                      <tr key={l.code} className={selected === node ? 'sel' : undefined} onMouseEnter={() => node && setSelected(node)}>
                        <td className="mono">
                          {node || '—'}
                          {l.code !== node && (
                            <div className="muted" style={{ fontSize: 11 }}>
                              mã {l.code}
                            </div>
                          )}
                        </td>
                        <td>{l.name}</td>
                        <td>
                          {LOCATION_KIND[l.kind] || l.kindName}
                          {isStationKind(l.kind) && l.ports != null && (
                            <div className="muted" style={{ fontSize: 12 }}>
                              {l.ports} cổng sạc · {l.charging ?? 0} đang dùng
                            </div>
                          )}
                        </td>
                        <td className="muted" style={{ fontSize: 12.5 }}>
                          {use.length ? use.map((x) => <div key={x}>{x}</div>) : '—'}
                        </td>
                        <td>
                          <div className="t-act">
                            <button type="button" className="btn sm" onClick={() => (admin ? setModal({ kind: 'edit', location: l }) : denyAdmin())}>
                              Sửa
                            </button>
                            <button type="button" className="btn sm danger" onClick={() => (admin ? setModal({ kind: 'delete', location: l }) : denyAdmin())}>
                              Xoá
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {!L.length && !nodes.length && (
                    <tr>
                      <td colSpan="5" className="muted">
                        Chưa có điểm nào. Tải file bản đồ ở màn Tầng & bản đồ trước.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )
        }}
      </Resource>

      {modal?.kind === 'create' && <LocationModal place={modal.place} onClose={close} />}
      {modal?.kind === 'edit' && <LocationModal location={modal.location} onClose={close} />}
      {modal?.kind === 'delete' && (
        <BlockedConfirm
          title={`Xoá vị trí ${modal.location.code}?`}
          blockers={modal.location.blockers || []}
          confirmLabel="Xoá vị trí"
          onClose={close}
          onConfirm={async () => {
            await run('locations.delete', { code: modal.location.code }, { silent: true })
            close()
          }}
        >
          <p style={{ margin: 0 }}>
            {modal.location.name} · {LOCATION_KIND[modal.location.kind] || modal.location.kindName} · tầng {modal.location.floor}.
          </p>
          {(modal.location.usedBy || []).some((x) => x.startsWith('Điểm lấy')) && (
            <div className="note warn">
              Sau khi xoá, loại nhiệm vụ dùng điểm này sẽ chưa có điểm lấy hàng ở tầng {modal.location.floor} cho tới khi bạn đặt điểm mới.
            </div>
          )}
        </BlockedConfirm>
      )}
    </>
  )
}
