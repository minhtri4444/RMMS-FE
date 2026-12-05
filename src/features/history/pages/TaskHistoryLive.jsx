import { Fragment, useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { RobotLink } from '../../../components/ui/RobotLink'
import { useResource } from '../../../hooks/useResource'
import { MISSION_STATUS, label, tone } from '../../../constants/labels'
import { formatClock } from '../../../utils/format'

// Các tab lọc: mỗi tab là một nhóm trạng thái gửi lên GET /tasks?status=
const TABS = [
  ['all', 'Tất cả', 'COMPLETED,COMPLETED_BY_HUMAN,DELIVERY_FAILED,RESCHEDULED,CANCELLED'],
  ['done', 'Hoàn thành', 'COMPLETED'],
  ['human', 'Người giao tay', 'COMPLETED_BY_HUMAN'],
  ['failed', 'Giao không thành công', 'DELIVERY_FAILED'],
  ['again', 'Chờ giao lại', 'RESCHEDULED'],
  ['cancel', 'Đã huỷ', 'CANCELLED'],
]

function Timeline({ id }) {
  const tl = useResource('history.timeline', { id })
  return (
    <Resource state={tl}>
      {(data) => (
        <div className="seq">
          {data.items.map((e, i) => (
            <div key={i} className="s done">
              <span className="n">{i + 1}</span>
              <span>
                <b>{e.toStatus ? label(MISSION_STATUS, e.toStatus) : e.event}</b>
                {e.reason && <span className="muted"> · {e.reason}</span>}
                {e.actor && <span className="muted"> · {e.actor}</span>}
              </span>
              <span className="muted num">{formatClock(e.occurredAt)}</span>
            </div>
          ))}
        </div>
      )}
    </Resource>
  )
}

export function TaskHistoryLive() {
  const [tab, setTab] = useState('all')
  const [open, setOpen] = useState(null)
  const status = TABS.find((t) => t[0] === tab)[2]
  const tasks = useResource('history.tasks', { status })
  const depts = useResource('departments')
  const deptName = (code) => depts.data?.items.find((d) => d.code === code)?.name || code

  return (
    <>
      <PageHeader screen="taskHistory">Nhiệm vụ đã xong, đã huỷ, giao không thành công hoặc phải giao lại. Bấm một dòng để xem các lần đổi trạng thái.</PageHeader>
      <div className="tabs">
        {TABS.map(([k, v]) => (
          <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => (setTab(k), setOpen(null))}>
            {v}
          </button>
        ))}
      </div>
      <Resource state={tasks}>
        {(data) => (
          <div className="card tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nhiệm vụ</th>
                  <th>Nội dung</th>
                  <th>Giao tới</th>
                  <th>Robot</th>
                  <th>Tạo lúc</th>
                  <th>Xong lúc</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((t) => (
                  <Fragment key={t.id}>
                    <tr className="click" onClick={() => setOpen(open === t.missionCode ? null : t.missionCode)}>
                      <td className="mono nw">
                        {t.missionCode} <PriorityChip priority={t.priority} />
                      </td>
                      <td>
                        {t.itemName} × {t.quantity}
                      </td>
                      <td>{deptName(t.department)}</td>
                      <td>
                        <RobotLink id={t.robotCode} />
                      </td>
                      <td className="num">{formatClock(t.createdAt)}</td>
                      <td className="num">{formatClock(t.completedAt)}</td>
                      <td>
                        <Chip tone={tone(MISSION_STATUS, t.status)}>{label(MISSION_STATUS, t.status)}</Chip>{' '}
                        {t.failCount > 0 && t.status !== 'DELIVERY_FAILED' && (
                          <Chip tone="warn" plain>
                            {t.failCount} lần không thành công
                          </Chip>
                        )}
                      </td>
                    </tr>
                    {open === t.missionCode && (
                      <tr>
                        <td colSpan="7" style={{ background: 'var(--surface-2)' }}>
                          <Timeline id={t.missionCode} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {!data.items.length && (
                  <tr>
                    <td colSpan="7">
                      <div className="empty">Không có nhiệm vụ nào.</div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {data.total > data.items.length && (
              <p className="muted" style={{ fontSize: 12.5 }}>
                Hiện {data.items.length} / {data.total} nhiệm vụ mới nhất.
              </p>
            )}
          </div>
        )}
      </Resource>
    </>
  )
}
