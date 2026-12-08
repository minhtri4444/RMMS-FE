import { useResource } from '../../../hooks/useResource'
import { formatKg } from '../../../utils/format'

export function ItemCatalog() {
  const items = useResource('items').data
  const missionTypes = useResource('missionTypes').data
  const robotTypes = useResource('robotTypes').data
  if (!items || !missionTypes || !robotTypes) return null
  const groups = missionTypes.items.filter((m) => m.mode === 'BATCH')

  return (
    <details className="card tbl-wrap">
      <summary>
        <b>Tra cứu danh mục &amp; sức chứa ngăn</b> <span className="muted">({items.items.length} mặt hàng)</span>
      </summary>
      <div style={{ marginTop: 10 }}>
        <table>
          <thead>
            <tr>
              <th>Mã</th>
              <th>Mặt hàng</th>
              <th>Quy cách</th>
              <th>Khối lượng</th>
              <th>Tối đa / ngăn</th>
              <th>1 ngăn đầy</th>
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
                      · {rt.name}: {rt.slots} ngăn {rt.slotSize || ''}, ≤ {rt.slotKg} kg/ngăn{m.enabled ? '' : ' · đang tắt'}
                    </span>
                  </td>
                </tr>
                {items.items.filter((i) => i.missionType === m.code).map((i) => (
                  <tr key={i.code}>
                    <td className="mono nw">{i.code}</td>
                    <td><b>{i.name}</b></td>
                    <td className="muted" style={{ fontSize: 12.5 }}>{i.pack}</td>
                    <td className="num nw">{formatKg(i.kg)} / {i.unit}</td>
                    <td className="num nw"><b>{i.capPerSlot}</b> {i.unit}</td>
                    <td className="num nw">{formatKg(i.fullSlotKg)} <span className="muted">· {i.slotLoadPct}%</span></td>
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
