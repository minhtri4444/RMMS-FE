import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Kpi } from '../../../components/ui/Kpi'
import { Loading } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { formatKg } from '../../../utils/format'
import { ItemModal } from '../components/AdminModals'

export function ItemsPage() {
  const data = useResource('items').data
  const types = (useResource('missionTypes').data?.items || []).filter((m) => m.mode === 'BATCH')
  const robotTypes = useResource('robotTypes').data?.items || []
  const [edit, setEdit] = useState(null)
  if (!data) return <Loading />
  const items = data.items
  const rtOf = (m) => robotTypes.find((t) => t.code === m.robotType) || {}
  const editing = edit && items.find((i) => i.code === edit)
  const editType = editing && types.find((m) => m.code === editing.missionType)
  return (
    <>
      <PageHeader screen="items">
        Món hàng robot được chở và số lượng tối đa vừa một ngăn. Món không có trong danh mục thì không tạo được nhiệm vụ (C3); số lượng vượt sức chứa một ngăn được tự tách (C2, BR-34).
      </PageHeader>
      <div className="kpis">
        <Kpi label="Mặt hàng" value={items.length} sub={types.map((m) => m.name + ': ' + items.filter((i) => i.missionType === m.code).length).join(' · ')} />
        <Kpi label="File mẫu import" value={data.templateVersion} sub="sinh lại mỗi khi danh mục đổi" />
      </div>
      <div className="card tbl-wrap">
        <h2>Danh mục mặt hàng &amp; sức chứa mỗi ngăn</h2>
        <p className="muted" style={{ fontSize: 12.5, margin: '-4px 0 10px' }}>
          Tối đa mỗi ngăn × khối lượng một đơn vị không được vượt tải mỗi ngăn của robot. Đổi sức chứa chỉ áp dụng cho các yêu cầu tạo sau.
        </p>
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
          {types.map((m) => {
            const rt = rtOf(m)
            return (
              <tbody key={m.code}>
                <tr className="grp">
                  <td colSpan="8">
                    <b>{m.name}</b>{' '}
                    <span className="muted">
                      · {rt.name}: {rt.slots} ngăn {rt.slotSize || ''}, tối đa {rt.slotKg} kg mỗi ngăn{m.enabled ? '' : ' · loại này đang tắt'}
                    </span>
                  </td>
                </tr>
                {items.filter((i) => i.missionType === m.code).map((i) => (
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
                      <button type="button" className="btn sm" onClick={() => setEdit(i.code)}>
                        Sửa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            )
          })}
        </table>
      </div>
      {editing && <ItemModal item={editing} missionType={editType} robotType={editType && rtOf(editType)} onClose={() => setEdit(null)} />}
    </>
  )
}
