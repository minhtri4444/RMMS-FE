import { Fragment, useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { RobotLink } from '../../../components/ui/RobotLink'
import { useResource } from '../../../hooks/useResource'

function PlanTasks({ id }) {
  const plan = useResource('plans.detail', { id })
  return (
    <Resource state={plan}>
      {(p) => (
        <>
          <div className="muted" style={{ marginBottom: 4 }}>{p.why}</div>
          {p.trips.flatMap((trip) =>
            trip.tasks.map((t) => (
              <div key={t.id} className="actions" style={{ padding: '3px 0' }}>
                <span className="mono">{t.id}</span> {t.departmentName} <PriorityChip priority={t.priority} /> <RobotLink id={trip.robotId} /> <span className="muted">{t.itemText}</span>
              </div>
            )),
          )}
          {!p.trips.length && <span className="muted">Không có chi tiết.</span>}
        </>
      )}
    </Resource>
  )
}

export function DispatchHistoryLive() {
  const plans = useResource('plans.released')
  const [open, setOpen] = useState(null)
  return (
    <>
      <PageHeader screen="dispatchHistory">Mọi lần phát lệnh: ai phát, lúc nào, nguồn kế hoạch (AI hay dự phòng), có chỉnh tay không, kết quả. Bấm một dòng để xem đơn.</PageHeader>
      <Resource state={plans}>
        {(data) => (
          <div className="card tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lô</th>
                  <th>Phát lệnh</th>
                  <th>Bởi</th>
                  <th>Nhiệm vụ</th>
                  <th>Chuyến</th>
                  <th>Nguồn</th>
                  <th>Chỉnh tay</th>
                  <th>Quãng đường</th>
                  <th>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((b) => (
                  <Fragment key={b.id}>
                    <tr className="click" onClick={() => setOpen(open === b.id ? null : b.id)}>
                      <td className="mono">{b.id}</td>
                      <td className="num">{b.time}</td>
                      <td>{b.by}</td>
                      <td className="num">{b.tasks}</td>
                      <td className="num">{b.trips}</td>
                      <td>{b.source === 'AI' ? <Chip tone="accent">AI</Chip> : <Chip tone="warn">Dự phòng</Chip>}</td>
                      <td className="num">{b.adjust}</td>
                      <td className="num">
                        {b.distance} m <span className="muted">/ {b.baseDistance}</span>
                      </td>
                      <td>{b.result}</td>
                    </tr>
                    {open === b.id && (
                      <tr>
                        <td colSpan="9" style={{ background: 'var(--surface-2)' }}>
                          <PlanTasks id={b.id} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {!data.items.length && (
                  <tr>
                    <td colSpan="9" className="muted">Chưa có lần phát lệnh nào.</td>
                  </tr>
                )}
              </tbody>
            </table>
            <p className="muted" style={{ fontSize: 12.5 }}>Quãng đường: kế hoạch đã phát / cách xếp đơn giản (mỗi chuyến một đơn theo điểm ưu tiên).</p>
          </div>
        )}
      </Resource>
    </>
  )
}
