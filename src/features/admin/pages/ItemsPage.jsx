import { useState } from 'react'
import { FileSpreadsheet, Package, PlusCircle } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Kpi } from '../../../components/ui/Kpi'
import { Loading } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { useCommand } from '../../../hooks/useCommand'
import { useResource } from '../../../hooks/useResource'
import { formatKg } from '../../../utils/format'
import { ItemModal } from '../components/AdminModals'

export function ItemsPage() {
  const run = useCommand()
  const data = useResource('items').data
  const off = (useResource('items.off').data?.items || []).map((i) => ({ ...i, off: true }))
  const types = (useResource('missionTypes').data?.items || []).filter((m) => m.mode === 'BATCH')
  const robotTypes = useResource('robotTypes').data?.items || []
  const [modal, setModal] = useState(null) // 'new' hoặc mã mặt hàng đang sửa
  if (!data) return <Loading />
  const items = data.items
  // hai danh sách tải riêng: vừa bật hoặc tắt xong, một mặt hàng có thể nằm trong cả hai trong chốc lát
  const all = [...items, ...off.filter((o) => !items.some((i) => i.code === o.code))]
  const rtOf = (m) => robotTypes.find((t) => t.code === m.robotType) || {}
  const editing = all.find((i) => i.code === modal)
  return (
    <>
      <PageHeader
        screen="items"
        actions={
          <button type="button" className="btn pri" disabled={!types.length} onClick={() => setModal('new')}>
            <PlusCircle size={15} />
            Thêm mặt hàng
          </button>
        }
      >
        Danh mục hàng hoá được phép vận chuyển và sức chứa tối đa cho mỗi ngăn robot.
      </PageHeader>
      <div className="kpis">
        <Kpi icon={Package} label="Mặt hàng đang dùng" value={items.length} sub={types.map((m) => m.name + ': ' + items.filter((i) => i.missionType === m.code).length).join(' · ') + (off.length ? ` · ${off.length} đang tắt` : '')} />
        <Kpi icon={FileSpreadsheet} label="File mẫu Excel" value={data.templateVersion} sub="tự cập nhật khi đổi danh mục" />
      </div>
      <div className="card tbl-wrap">
        <h2>Danh mục &amp; sức chứa mỗi ngăn</h2>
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
                      · {rt.name}: {rt.slots} ngăn {rt.slotSize || ''}, ≤ {rt.slotKg} kg/ngăn{m.enabled ? '' : ' · đang tắt'}
                    </span>
                  </td>
                </tr>
                {all.filter((i) => i.missionType === m.code).map((i) => (
                  <tr key={i.code} className={i.off ? 'off' : ''}>
                    <td className="mono nw">{i.code}</td>
                    <td><b>{i.name}</b>{i.off && <> <Chip plain>Đang tắt</Chip></>}</td>
                    <td className="muted" style={{ fontSize: 12.5 }}>{i.pack}</td>
                    <td className="num nw">{formatKg(i.kg)} / {i.unit}</td>
                    <td className="num nw"><b>{i.capPerSlot}</b> {i.unit}</td>
                    <td className="num nw">{formatKg(i.fullSlotKg)} <span className="muted">· {i.slotLoadPct}%</span></td>
                    <td className="muted" style={{ fontSize: 12.5 }}>{i.limitedBy}</td>
                    <td>
                      <div className="t-act">
                        <button type="button" className="btn sm" onClick={() => setModal(i.code)}>
                          Sửa
                        </button>
                        <button type="button" className="btn sm" onClick={() => run('items.toggle', { code: i.code, active: !!i.off }).catch(() => {})}>
                          {i.off ? 'Bật' : 'Tắt'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            )
          })}
        </table>
      </div>
      {(editing || modal === 'new') && <ItemModal item={editing} types={types} robotTypes={robotTypes} onClose={() => setModal(null)} />}
    </>
  )
}
