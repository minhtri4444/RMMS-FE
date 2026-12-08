import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Clock, HandHelping, Layers } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { usePolling } from '../../../hooks/usePolling'
import { selectRole } from '../../auth/authSlice'
import { ROLES } from '../../../constants/roles'
import { formatDuration } from '../../../utils/format'
import { IncidentDetail } from '../components/IncidentDetail'

function Detail({ id, canOperate }) {
  const run = useCommand()
  const detail = useResource('incidents.detail', { id })
  const [last, setLast] = useState(null)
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
          ? 'Cảnh báo robot, nhiệm vụ và hệ thống. Chọn xử lý theo đề xuất phù hợp với trạng thái hàng trên xe.'
          : 'Theo dõi cảnh báo, sự cố và tiến độ xử lý của Operator (chế độ chỉ xem).'}
      </PageHeader>

      {!data ? (
        <Resource state={list}>{() => null}</Resource>
      ) : (
        <>
          {!canOperate && (
            <div className="kpis">
              <Kpi icon={AlertTriangle} label="Đang mở" value={data.stats.open} sub={data.stats.open ? `lâu nhất ${formatDuration(data.stats.oldestOpenSeconds)}` : 'không có'} color={data.stats.open ? 'var(--crit)' : undefined} />
              <Kpi icon={CheckCircle2} label="Đã xử lý" value={data.stats.resolved} sub={data.stats.resolved ? `${data.stats.byOperator} Operator · ${data.stats.auto} tự đóng` : 'chưa có'} />
              <Kpi
                icon={Clock}
                label="Xử lý TB"
                value={data.stats.avgOperatorSeconds == null ? '—' : formatDuration(data.stats.avgOperatorSeconds)}
                sub={data.stats.avgOperatorSeconds == null ? 'chưa có dữ liệu' : 'tính từ lúc phát hiện'}
              />
              <Kpi icon={HandHelping} label="Giao tay" value={data.stats.deliveredByHuman} sub="nhiệm vụ giao trực tiếp" />
              <Kpi icon={Layers} label="Tổng hôm nay" value={data.stats.total} sub="tất cả sự cố" />
            </div>
          )}

          <div className="grid g-map">
            <div className="card">
              {picked || data.defaultId ? (
                <Detail id={picked || data.defaultId} canOperate={canOperate} />
              ) : (
                <div className="empty">
                  <span>{canOperate ? 'Không có cảnh báo đang mở. Có thể dùng nút “Giả lập tình huống” ở thanh trên để thử.' : 'Không có cảnh báo nào.'}</span>
                </div>
              )}
            </div>
            <div className="card" style={{ padding: '10px 12px', alignSelf: 'start' }}>
              <div className="tabs" style={{ marginBottom: 8 }}>
                {data.filters.map((f) => (
                  <button key={f.key} type="button" className={f.key === data.filter ? 'on' : ''} onClick={() => setFilter(f.key)}>
                    {f.label}
                    <span className="tab-n">{f.count}</span>
                  </button>
                ))}
              </div>
              <div className="list">
                {data.items.map((i) => (
                  <div key={i.id} className="it" onClick={() => select(i.id)} style={(picked || data.defaultId) === i.id ? { background: 'var(--accent-soft)' } : undefined}>
                    <div style={{ minWidth: 0 }}>
                      <b>{i.id}</b> · {i.robotId} <span className="mono muted" style={{ fontSize: 11 }}>{i.doc.code}</span>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {i.typeName} · {i.time}
                      </div>
                    </div>
                    <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {i.status === 'OPEN' && <Chip tone={i.severity.tone}>{i.severity.label}</Chip>}
                      <Chip tone={i.phase.tone}>{i.phase.label}</Chip>
                    </span>
                  </div>
                ))}
                {!data.items.length && <p className="muted" style={{ padding: '8px 4px', margin: 0, fontSize: 13 }}>Không có sự cố.</p>}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
