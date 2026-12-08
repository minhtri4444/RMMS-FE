import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { notify } from '../../../utils/notify'
import { ROLES } from '../../../constants/roles'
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
  const [placing, setPlacing] = useState(false)
  // { kind: 'create' | 'edit' | 'delete', location?, place? }
  const [modal, setModal] = useState(null)
  const close = () => setModal(null)
  const all = locations.data?.items || []

  // Mã gợi ý như locModal() của engine: <tầng>-P<n> chưa ai dùng
  const nextCode = () => {
    let n = all.length
    let code
    do code = `${floor}-P${n++}`
    while (all.some((l) => l.code === code))
    return code
  }
  const place = (x, y) => {
    if (!placing) return
    setModal({ kind: 'create', place: { floor, x, y, code: nextCode() } })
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
            <button type="button" className={`btn ${placing ? 'pri' : ''}`} onClick={() => (admin ? setPlacing((p) => !p) : denyAdmin())}>
              <MapPin size={14} />
              {placing ? 'Chọn vị trí trên bản đồ…' : 'Thêm điểm'}
            </button>
          </>
        }
      >
        Đặt các điểm lên bản đồ: phòng thuốc, kho, khoa nhận, trạm rác, điểm gom rác, trạm sạc, đoạn hành lang. Sửa tên, loại, toạ độ hoặc xoá điểm không còn dùng.
      </PageHeader>
      {map.data && (
        <>
          <div className="map-wrap">
            <FloorMap map={map.data} live={false} labels onPlace={placing ? place : undefined} />
          </div>
          <MapLegend robotTypes={robotTypes} live={false} />
        </>
      )}
      <Resource state={locations}>
        {(data) => {
          const L = data.items.filter((l) => l.floor === floor)
          return (
            <div className="card tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Tên</th>
                    <th>Loại</th>
                    <th>Toạ độ</th>
                    <th>Đang được dùng</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {L.map((l) => {
                    const use = l.usedBy || []
                    return (
                      <tr key={l.code}>
                        <td className="mono">{l.code}</td>
                        <td>{l.name}</td>
                        <td>
                          {LOCATION_KIND[l.kind] || l.kindName}
                          {isStationKind(l.kind) && l.ports != null && (
                            <div className="muted" style={{ fontSize: 12 }}>
                              {l.ports} cổng sạc · {l.charging ?? 0} đang dùng
                            </div>
                          )}
                        </td>
                        <td className="num muted">{l.x != null ? `${Math.round(l.x)}, ${Math.round(l.y)}` : '—'}</td>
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
                  {!L.length && (
                    <tr>
                      <td colSpan="6" className="muted">
                        Tầng này chưa có vị trí nào. Bấm “Thêm điểm” rồi chọn trên bản đồ.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )
        }}
      </Resource>

      {modal?.kind === 'create' && <LocationModal place={modal.place} onClose={close} onDone={() => setPlacing(false)} />}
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
