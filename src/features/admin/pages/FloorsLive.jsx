import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { selectRobots } from '../../live/liveSlice'
import { FloorMap } from '../../live/components/FloorMap'
import { SCREENS } from '../../../constants/navigation'

function EditModal({ floor, onClose }) {
  const run = useCommand()
  const [name, setName] = useState(floor.name)
  const [description, setDescription] = useState(floor.description || '')
  const [error, setError] = useState('')
  const save = () =>
    run('floors.update', { code: floor.code, name: name.trim(), description: description.trim() || null }, { silent: true })
      .then(onClose)
      .catch((e) => setError(e.message))
  return (
    <Modal title={`Sửa tầng ${floor.code}`} onClose={onClose}>
      <div className="form">
        <label className="f">
          Tên hiển thị
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="f">
          Mô tả
          <input value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
      </div>
      <ModalFooter error={error} onClose={onClose} onSubmit={save} submitLabel="Lưu" disabled={!name.trim()} />
    </Modal>
  )
}

function FloorCard({ floor, robots, onEdit }) {
  const map = useResource('floors.map', { floor: floor.code })
  const here = robots.filter((r) => r.floor === floor.code).length
  return (
    <div className="card">
      <div className="trip-h">
        <div>
          <h2 style={{ margin: 0 }}>
            {floor.name} <span className="mono muted">{floor.code}</span>
          </h2>
          {floor.description && <div className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>{floor.description}</div>}
        </div>
        <button type="button" className="btn sm" onClick={onEdit}>
          Đổi tên / sửa
        </button>
      </div>
      <div className="rd-grid" style={{ margin: '12px 0' }}>
        <div className="mini">
          <b>{map.data ? map.data.locations.length : '…'}</b>
          <span>vị trí</span>
        </div>
        <div className="mini">
          <b>{here}</b>
          <span>robot</span>
        </div>
      </div>
      <div className="map-wrap">{map.data && <FloorMap map={map.data} />}</div>
      <div className="actions" style={{ marginTop: 10 }}>
        <Link className="btn sm" to={`${SCREENS.locations.path}?floor=${floor.code}`}>
          Sửa vị trí →
        </Link>
      </div>
    </div>
  )
}

export function FloorsLive() {
  const floors = useResource('floors')
  const robots = useSelector(selectRobots)
  const [edit, setEdit] = useState(null)
  return (
    <>
      <PageHeader screen="floors">Mỗi tầng có một bản đồ riêng. Đổi tên, sửa mô tả không cần sửa code (tiêu chí demo 1).</PageHeader>
      <Resource state={floors}>
        {(data) => (
          <div className="grid g2 gwide">
            {data.items.map((f) => (
              <FloorCard key={f.code} floor={f} robots={robots} onEdit={() => setEdit(f)} />
            ))}
          </div>
        )}
      </Resource>
      {edit && <EditModal floor={edit} onClose={() => setEdit(null)} />}
    </>
  )
}
