import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { FloorMap } from '../../live/components/FloorMap'

function EditModal({ loc, onClose }) {
  const run = useCommand()
  const [name, setName] = useState(loc.name)
  const [error, setError] = useState('')
  // Node bản đồ của vị trí trùng mã vị trí (dữ liệu seed); GET /locations chưa trả node riêng
  const save = () =>
    run('locations.update', { code: loc.code, name: name.trim(), floor: loc.floor, kind: loc.kind, mapNodeCode: loc.node ?? loc.code }, { silent: true })
      .then(onClose)
      .catch((e) => setError(e.message))
  return (
    <Modal title={`Sửa vị trí ${loc.code}`} onClose={onClose}>
      <label className="f">
        Tên
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="muted" style={{ fontSize: 12.5 }}>
        {loc.kindName} · {loc.floorName}. Loại và tầng không đổi được ở đây.
      </p>
      <ModalFooter error={error} onClose={onClose} onSubmit={save} submitLabel="Lưu" disabled={!name.trim()} />
    </Modal>
  )
}

export function LocationsLive() {
  const [params, setParams] = useSearchParams()
  const floors = useResource('floors')
  const floor = params.get('floor') || floors.data?.items[0]?.code
  const map = useResource('floors.map', { floor }, { skip: !floor })
  const locations = useResource('locations', { floor }, { skip: !floor })
  const run = useCommand()
  const [edit, setEdit] = useState(null)

  const stop = (l) => window.confirm(`Ngừng dùng ${l.code}? Backend từ chối nếu còn đơn chờ hoặc lịch dùng vị trí này.`) && run('locations.setActive', { code: l.code, active: false })

  return (
    <>
      <PageHeader
        screen="locations"
        actions={
          <div className="seg-tabs" role="group">
            {(floors.data?.items || []).map((f) => (
              <button key={f.code} type="button" className={floor === f.code ? 'on' : ''} onClick={() => setParams({ floor: f.code })}>
                {f.code}
              </button>
            ))}
          </div>
        }
      >
        Các điểm trên bản đồ: phòng thuốc, kho, khoa nhận, trạm rác, điểm gom rác, trạm sạc, đoạn hành lang. Sửa tên hoặc ngừng dùng điểm không còn dùng.
      </PageHeader>
      {map.data && (
        <div className="map-wrap">
          <FloorMap map={map.data} />
        </div>
      )}
      <Resource state={locations}>
        {(data) => (
          <div className="card tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Tên</th>
                  <th>Loại</th>
                  <th>Toạ độ</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((l) => (
                  <tr key={l.code}>
                    <td className="mono">{l.code}</td>
                    <td>{l.name}</td>
                    <td>
                      {l.kindName}
                      {l.ports != null && <div className="muted" style={{ fontSize: 12 }}>{l.ports} cổng sạc</div>}
                    </td>
                    <td className="num muted">
                      {Math.round(l.x)}, {Math.round(l.y)}
                    </td>
                    <td>
                      <div className="t-act">
                        <button type="button" className="btn sm" onClick={() => setEdit(l)}>
                          Sửa
                        </button>
                        <button type="button" className="btn sm danger" onClick={() => stop(l)}>
                          Ngừng dùng
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!data.items.length && (
                  <tr>
                    <td colSpan="5" className="muted">Tầng này chưa có vị trí nào.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
      {edit && <EditModal loc={edit} onClose={() => setEdit(null)} />}
    </>
  )
}
