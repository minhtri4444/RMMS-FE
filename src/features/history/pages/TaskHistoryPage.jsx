import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'
import { TaskInfoModal } from '../components/TaskInfoModal'

export function TaskHistoryPage() {
  const [tab, setTab] = useState('all')
  const [info, setInfo] = useState(null)
  const state = useResource('tasks.history', { tab })

  return (
    <>
      <PageHeader screen="taskHistory">Nhiệm vụ đã hoàn thành, đã huỷ hoặc giao không thành công trong ngày. Bấm một dòng để xem chi tiết.</PageHeader>
      <Resource state={state}>
        {(data) => (
          <>
            <div className="tabs">
              {data.tabs.map((x) => (
                <button key={x.key} type="button" className={data.tab === x.key ? 'on' : ''} onClick={() => setTab(x.key)}>
                  {x.label}
                  <span className="tab-n">{x.count}</span>
                </button>
              ))}
            </div>
            <div className="card tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Nhiệm vụ</th>
                    <th>Nội dung &amp; Khoa nhận</th>
                    <th>Robot</th>
                    <th>Thời gian</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((t) => (
                    <tr key={t.id} className="click" onClick={() => setInfo(t)}>
                      <td className="nw">
                        <b className="mono">{t.id}</b>
                        <div className="muted" style={{ fontSize: 12 }}>{t.typeName}</div>
                      </td>
                      <td>
                        <div><b>{t.itemText}</b></div>
                        <div className="muted" style={{ fontSize: 12.5 }}>→ {t.departmentName || t.department}</div>
                      </td>
                      <td className="nw">{t.robotId ? <span className="mono">{t.robotId}</span> : '—'}</td>
                      <td className="num nw">
                        <div>{t.createdAt} → {t.doneAt || '—'}</div>
                      </td>
                      <td>
                        <Chip tone={t.statusTone} title={t.failReason || undefined}>
                          {t.statusLabel}
                        </Chip>{' '}
                        {t.failCount > 0 && t.status !== 'DELIVERY_FAILED' && (
                          <Chip tone="warn" plain>{t.failCount} lần lỗi</Chip>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!data.items.length && (
                    <tr>
                      <td colSpan="5">
                        <div className="empty">Không có nhiệm vụ nào.</div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Resource>
      {info && <TaskInfoModal task={info} onClose={() => setInfo(null)} />}
    </>
  )
}
