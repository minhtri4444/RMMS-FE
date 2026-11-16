import { useResource } from '../../../hooks/useResource'
import { formatKg } from '../../../utils/format'

// Bảng tra: mỗi mặt hàng chở được tối đa bao nhiêu trong một ngăn
export function ItemCatalog() {
  const items = useResource('items').data
  const missionTypes = useResource('missionTypes').data
  const robotTypes = useResource('robotTypes').data
  if (!items || !missionTypes || !robotTypes) return null
  const groups = missionTypes.items.filter((m) => m.mode === 'BATCH')

  return (
    <details className="card tbl-wrap">
      <summary>
        <b>Danh mục mặt hàng và sức chứa mỗi ngăn</b>{' '}
        <span className="muted">({items.items.length} mặt hàng, Administrator sửa ở màn Danh mục hàng)</span>
      </summary>
      <div style={{ marginTop: 10 }}>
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
            </tr>
          </thead>
          {groups.map((m) => {
            const rt = robotTypes.items.find((t) => t.code === m.robotType)
            return (
              <tbody key={m.code}>
                <tr className="grp">
                  <td colSpan="7">
                    <b>{m.name}</b>{' '}
                    <span className="muted">
                      · {rt.name}: {rt.slots} ngăn {rt.slotSize || ''}, tối đa {rt.slotKg} kg mỗi ngăn{m.enabled ? '' : ' · loại này đang tắt'}
                    </span>
                  </td>
                </tr>
                {items.items.filter((i) => i.missionType === m.code).map((i) => (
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
                  </tr>
                ))}
              </tbody>
            )
          })}
        </table>
      </div>
    </details>
  )
}
