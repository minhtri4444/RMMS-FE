import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Kpi } from '../../../components/ui/Kpi'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { formatKg } from '../../../utils/format'

// GET /items trả nhãn tiếng Việt, PUT nhận mã
const LIMIT = { 'Khối lượng': 'WEIGHT', 'Thể tích ngăn': 'VOLUME' }

function EditModal({ item, onClose }) {
  const run = useCommand()
  const [name, setName] = useState(item.name)
  const [cap, setCap] = useState(item.capPerSlot)
  const [error, setError] = useState('')
  const save = () =>
    run(
      'items.update',
      { code: item.code, name: name.trim(), missionType: item.missionType, unit: item.unit, maxQtyPerSlot: +cap, packaging: item.pack, kgPerUnit: item.kg, capacityLimitReason: LIMIT[item.limitedBy] || 'POLICY' },
      { silent: true },
    )
      .then(onClose)
      .catch((e) => setError(e.message))
  return (
    <Modal title={`Sửa ${item.code}`} onClose={onClose}>
      <div className="form">
        <label className="f">
          Tên
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="f">
          Tối đa mỗi ngăn ({item.unit})
          <input type="number" min="1" value={cap} onChange={(e) => setCap(e.target.value)} />
        </label>
      </div>
      <p className="muted" style={{ fontSize: 12.5 }}>Tối đa mỗi ngăn × {formatKg(item.kg)} không được vượt tải mỗi ngăn của robot. Chỉ áp dụng cho yêu cầu tạo sau.</p>
      <ModalFooter error={error} onClose={onClose} onSubmit={save} submitLabel="Lưu" disabled={!name.trim() || !(+cap > 0)} />
    </Modal>
  )
}

export function ItemsLive() {
  const items = useResource('items')
  const missionTypes = useResource('missionTypes')
  const [edit, setEdit] = useState(null)
  const types = (missionTypes.data?.items || []).filter((m) => m.mode === 'BATCH')
  return (
    <>
      <PageHeader screen="items">
        Món hàng robot được chở và số lượng tối đa vừa một ngăn. Món không có trong danh mục thì không tạo được nhiệm vụ (C3); số lượng vượt sức chứa một ngăn được tự tách (C2, BR-34).
      </PageHeader>
      <Resource state={items}>
        {(data) => (
          <>
            <div className="kpis">
              <Kpi label="Mặt hàng" value={data.items.length} sub={types.map((m) => `${m.name}: ${data.items.filter((i) => i.missionType === m.code).length}`).join(' · ')} />
              <Kpi label="Tối đa mỗi dòng import" value={data.maxPerRow} sub="đơn vị" />
            </div>
            <div className="card tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Mặt hàng</th>
                    <th>Quy cách</th>
                    <th>Khối lượng</th>
                    <th>Tối đa mỗi ngăn</th>
                    <th>Một ngăn đầy</th>
                    <th>Giới hạn bởi</th>
                    <th />
                  </tr>
                </thead>
                {types.map((m) => (
                  <tbody key={m.code}>
                    <tr className="grp">
                      <td colSpan="8">
                        <b>{m.name}</b> <span className="muted">· {m.robotType}{m.enabled ? '' : ' · loại này đang tắt'}</span>
                      </td>
                    </tr>
                    {data.items
                      .filter((i) => i.missionType === m.code)
                      .map((i) => (
                        <tr key={i.code}>
                          <td className="mono nw">{i.code}</td>
                          <td>
                            <b>{i.name}</b>
                          </td>
                          <td className="muted" style={{ fontSize: 12.5 }}>{i.pack}</td>
                          <td className="num nw">
                            {formatKg(i.kg)} / {i.unit}
                          </td>
                          <td className="num nw">
                            <b>{i.capPerSlot}</b> {i.unit}
                          </td>
                          <td className="num nw">
                            {formatKg(i.fullSlotKg)} <span className="muted">· {i.slotLoadPct}% tải ngăn</span>
                          </td>
                          <td className="muted" style={{ fontSize: 12.5 }}>{i.limitedBy}</td>
                          <td>
                            <button type="button" className="btn sm" onClick={() => setEdit(i)}>
                              Sửa
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                ))}
              </table>
            </div>
          </>
        )}
      </Resource>
      {edit && <EditModal item={edit} onClose={() => setEdit(null)} />}
    </>
  )
}
