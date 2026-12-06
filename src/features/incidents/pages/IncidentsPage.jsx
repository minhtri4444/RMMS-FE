import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { usePolling } from '../../../hooks/usePolling'
import { selectRole } from '../../auth/authSlice'
import { ROLES } from '../../../constants/roles'
import { USE_MOCK } from '../../../services/api/apiClient'
import { formatDuration } from '../../../utils/format'
import { IncidentDetail } from '../components/IncidentDetail'
import { ScenarioPanel } from '../components/ScenarioPanel'

function Detail({ id, canOperate }) {
  const run = useCommand()
  const detail = useResource('incidents.detail', { id })
  const [last, setLast] = useState(null) // giữ bản cũ trong lúc tải lại để màn hình không nháy
  if (detail.data && detail.data !== last) setLast(detail.data)
  const incident = detail.data || (last && last.id === id ? last : null)
  usePolling(detail.reload, 1500, !!incident && incident.status === 'OPEN')
  if (!incident) return <div className="empty">{detail.error || 'Đang tải…'}</div>
  return <IncidentDetail key={incident.id} incident={incident} canOperate={canOperate} onAct={(body) => run('incidents.act', { id, ...body })} />
}

export function IncidentsPage() {
  const role = useSelector(selectRole)
  const canOperate = role === ROLES.OPERATOR
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState('open')
  const list = useResource('incidents', { filter })
  const [lastList, setLastList] = useState(null)
  if (list.data && list.data !== lastList) setLastList(list.data)
  const data = list.data || lastList
  const picked = params.get('id')
  const select = (id) => setParams(id ? { id } : {}, { replace: true })

  return (
    <>
      <PageHeader screen="incidents">
        {canOperate
          ? 'Cảnh báo về robot, nhiệm vụ và hệ thống, xử lý theo tài liệu “Sự cố và luồng xử lý” 05/11. Sự cố robot xử lý theo việc hàng đã lên xe hay chưa; nhiệm vụ đã phát lệnh không bị huỷ.'
          : 'Theo dõi cảnh báo, sự cố và cách Operator xử lý. Bạn đang xem ở chế độ chỉ xem.'}
      </PageHeader>

      {!data ? (
        <Resource state={list}>{() => null}</Resource>
      ) : (
        <>
          {!canOperate && (
            <div className="kpis">
              <Kpi label="Đang mở" value={data.stats.open} sub={data.stats.open ? `lâu nhất ${formatDuration(data.stats.oldestOpenSeconds)}` : 'không có'} color={data.stats.open ? 'var(--crit)' : undefined} />
              <Kpi label="Đã xử lý" value={data.stats.resolved} sub={data.stats.resolved ? `${data.stats.byOperator} do Operator · ${data.stats.auto} hệ thống hoặc robot tự đóng` : 'chưa có'} />
              <Kpi
                label="Thời gian xử lý TB"
                value={data.stats.avgOperatorSeconds == null ? '—' : formatDuration(data.stats.avgOperatorSeconds)}
                sub={data.stats.avgOperatorSeconds == null ? 'chưa có sự cố do Operator xử lý' : 'Operator xử lý, từ lúc phát hiện'}
              />
              <Kpi label="Giao tay" value={data.stats.deliveredByHuman} sub="nhiệm vụ COMPLETED_BY_HUMAN" />
              <Kpi label="Tổng" value={data.stats.total} sub="trong ngày" />
            </div>
          )}

          <div className="grid g-map">
            <div className="card">
              {picked || data.defaultId ? (
                <Detail id={picked || data.defaultId} canOperate={canOperate} />
              ) : (
                <div className="empty">
                  {canOperate ? 'Không có cảnh báo đang mở. Dùng khung “Giả lập tình huống” bên dưới để tạo từng trường hợp.' : 'Không có cảnh báo nào.'}
                </div>
              )}
            </div>
            <div className="card" style={{ padding: '8px 12px', alignSelf: 'start' }}>
              <div className="tabs" style={{ padding: '6px 2px 8px' }}>
                {data.filters.map((f) => (
                  <button key={f.key} type="button" className={f.key === data.filter ? 'on' : ''} onClick={() => setFilter(f.key)}>
                    {f.label} <span className="muted">{f.count}</span>
                  </button>
                ))}
              </div>
              <div className="list">
                {data.items.map((i) => (
                  <div key={i.id} className="it" onClick={() => select(i.id)} style={(picked || data.defaultId) === i.id ? { background: 'var(--surface-2)' } : undefined}>
                    <div style={{ minWidth: 0 }}>
                      <b>{i.id}</b> · {i.robotId} <span className="mono muted" style={{ fontSize: 11.5 }}>{i.doc.code}</span>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {i.categoryName} · {i.typeName} · {i.time}
                      </div>
                    </div>
                    <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {i.status === 'OPEN' && <Chip tone={i.severity.tone}>{i.severity.label}</Chip>}
                      <Chip tone={i.phase.tone}>{i.phase.label}</Chip>
                    </span>
                  </div>
                ))}
                {!data.items.length && <p className="muted" style={{ padding: '0 4px' }}>Không có.</p>}
              </div>
            </div>
          </div>

          {/* Với backend thật, /dev/scenarios chỉ có ở môi trường Development: trả 404 thì khung không hiện */}
          {canOperate && (USE_MOCK || import.meta.env.DEV) && <ScenarioPanel onCreated={select} />}
        </>
      )}
    </>
  )
}
