import { Clock, Package, RotateCcw, Route, Send, Trash2, Weight } from 'lucide-react'
import { Chip, DueChip, PriorityChip, RobotTag } from '../../../components/ui/Chips'
import { PRIORITIES, PRIORITY_LABEL } from '../../../constants/roles'
import { finishGap, fnum, formatKg } from '../../../utils/format'
import { taskNames } from '../missing'

function PrioritySelect({ task, onChange }) {
  return (
    <select className="btn sm" aria-label={`Ưu tiên ${task.id}`} value={task.priority} onChange={(e) => onChange(task.id, e.target.value)}>
      {PRIORITIES.map((p) => (
        <option key={p} value={p}>
          {PRIORITY_LABEL[p]}
        </option>
      ))}
    </select>
  )
}

function MoveSelect({ taskId, targets, fullByRobot, placeholder, allowWait, onMove }) {
  return (
    <select className="btn sm" aria-label={`${placeholder} ${taskId}`} value="" onChange={(e) => e.target.value && onMove(taskId, e.target.value === '__wait' ? null : e.target.value)}>
      <option value="">{placeholder}</option>
      {targets.map((id) => {
        const cap = fullByRobot?.[id]
        const full = cap && cap.used >= cap.slots
        return (
          <option key={id} value={id} disabled={!!full}>
            → {id}
            {full ? ` (đầy ${cap.used}/${cap.slots})` : ''}
          </option>
        )
      })}
      {allowWait && <option value="__wait">→ Để chờ</option>}
    </select>
  )
}

function TripCard({ trip, index, canEdit, fullByRobot, actions }) {
  return (
    <div className="trip">
      <div className="trip-h">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <b>Chuyến {index + 1}</b>
          <RobotTag color={trip.color} label={trip.robotId} />
          <span className="muted" style={{ fontSize: 12.5 }}>
            {trip.floor} · {trip.battery}% pin
          </span>
        </div>
        <div className="slots" title={`${trip.tasks.length}/${trip.slots} ngăn`}>
          {Array.from({ length: trip.slots }, (_, k) => (
            <i key={k} className={k < trip.tasks.length ? 'f' : ''} />
          ))}
        </div>
      </div>
      <div className="trip-meta">
        <span>
          <Package size={13} />
          {trip.tasks.length}/{trip.slots} ngăn
        </span>
        <span>
          <Weight size={13} />
          {formatKg(trip.weightKg)} / {trip.payloadKg} kg
        </span>
        <span>
          <Route size={13} />
          {trip.distance} m
        </span>
        <span>
          <Clock size={13} />
          Về lúc {trip.back}
        </span>
      </div>
      <div className="seq">
        <div className="s">
          <span className="n">L</span>
          <span>
            Lấy hàng · <b>{trip.pickupName}</b>
          </span>
          <span />
        </div>
        {trip.tasks.map((x, k) => (
          <div key={x.id} className="s pl">
            <span className="n">{k + 1}</span>
            <span>
              <b>{x.departmentName}</b> <PriorityChip priority={x.priority} /> <span className="mono muted">{x.id}</span>
              <br />
              <span className="muted" style={{ fontSize: 12 }}>
                Ngăn {k + 1} · {x.note} · {formatKg(x.weightKg)}
                {x.deadline ? ` · hạn ${x.deadlineText || x.deadline}` : ''} · dự kiến {x.eta}
              </span>
            </span>
            <span className="actions" style={{ gridColumn: 2, marginTop: 4 }}>
              <DueChip due={x.due} />
              {canEdit && (
                <>
                  <PrioritySelect task={x} onChange={actions.setPriority} />
                  <MoveSelect taskId={x.id} targets={trip.moveTargets} fullByRobot={fullByRobot} placeholder="Chuyển…" allowWait onMove={actions.moveTask} />
                </>
              )}
            </span>
          </div>
        ))}
        <div className="s">
          <span className="n">↩</span>
          <span className="muted">Về trạm {trip.homeName}</span>
          <span />
        </div>
      </div>
      {canEdit && (
        <div className="actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn sm ghost" onClick={() => actions.dropTrip(trip.robotId)}>
            Bỏ chuyến này
          </button>
        </div>
      )}
    </div>
  )
}

// Hai bên chở cùng số đơn. Không lấy mét để chấm hơn thua: nhiều robot chạy song song thì tổng mét dài hơn mà vẫn xong sớm hơn.
function Comparison({ plan }) {
  const isAi = plan.source === 'AI'
  const edited = plan.adjust > 0
  const gap = finishGap(plan)
  const cell = (win, label, value, base, extra) => (
    <div className={win ? 'win' : ''}>
      <span className="muted" style={{ fontSize: 12 }}>{label}</span>
      <b>
        {value}{' '}
        {base != null && (
          <span className="muted" style={{ fontSize: 12.5, fontWeight: 500 }}>
            / {base}
          </span>
        )}
      </b>
      {extra && <span className={win ? '' : 'muted'} style={{ fontSize: 11.5, color: win ? 'var(--ok)' : undefined, fontWeight: 600 }}>{extra}</span>}
    </div>
  )
  return (
    <div className="card">
      <div className="trip-h" style={{ marginBottom: 10 }}>
        <div>
          <h2 style={{ margin: 0 }}>{edited ? 'Kế hoạch đã chỉnh tay' : isAi ? 'Kế hoạch AI' : 'Kế hoạch dự phòng'} so với xếp tuần tự</h2>
          <span className="muted" style={{ fontSize: 12.5 }}>
            Cùng {plan.tasksCount} đơn này. Xếp tuần tự: theo thứ tự tạo, đầy robot này mới tới robot kế.
          </span>
        </div>
        <Chip tone={isAi ? 'accent' : 'warn'} plain>
          {edited ? `${isAi ? 'AI' : 'Dự phòng'} đề xuất, người đã chỉnh` : isAi ? 'Tối ưu AI' : 'Dự phòng'}
        </Chip>
      </div>
      <div className="cmp">
        {cell(!!gap?.sooner, 'Chuyến cuối về trạm', plan.finish, plan.baseFinish, gap?.text)}
        {cell(plan.lateCount < plan.baseLateCount, 'Đơn trễ hạn', plan.lateCount, plan.baseLateCount)}
        {cell(plan.late < plan.baseLate, 'Phút trễ, nhân mức ưu tiên', fnum(plan.late, 1), fnum(plan.baseLate, 1))}
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
        Quãng đường {plan.distance} m, xếp tuần tự {plan.baseDistance} m
      </div>
    </div>
  )
}

function LateTable({ plan, canEdit, actions }) {
  if (!plan.lateCount) {
    const hasDeadline = [...plan.trips.flatMap((t) => t.tasks), ...plan.waiting].some((t) => t.deadline || t.due)
    return hasDeadline ? <div className="note ok">Tất cả đơn có hạn đều giao đúng giờ.</div> : null
  }
  return (
    <div className="card" style={{ borderColor: 'var(--crit)' }}>
      <h2 style={{ color: 'var(--crit)' }}>{plan.lateCount} đơn dự kiến trễ hạn</h2>
      <div className="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Đơn</th>
              <th>Khoa</th>
              <th>Ưu tiên</th>
              <th>Hạn</th>
              <th>Dự kiến</th>
              <th>Trễ</th>
              <th>Lý do</th>
            </tr>
          </thead>
          <tbody>
            {plan.lateRows.map((x) => (
              <tr key={x.id}>
                <td className="mono">{x.id}</td>
                <td>{x.departmentName}</td>
                <td>{canEdit ? <PrioritySelect task={x} onChange={actions.setPriority} /> : <PriorityChip priority={x.priority} />}</td>
                <td className="num nw">{x.deadlineText || x.deadline}</td>
                <td className="num">{x.eta}</td>
                <td>
                  <Chip tone="crit" plain>{x.lateMinutes}'</Chip>
                </td>
                <td className="muted" style={{ fontSize: 12.5 }}>{x.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// Đơn mới tự vào bản nháp chưa sửa. Bản đã chỉnh tay thì hệ thống giữ nguyên, nên phải nhắc ở đây.
function MissingNote({ missing, edited, paused, onRedo }) {
  const urgent = missing.filter((t) => t.priority === 'URGENT').length
  return (
    <div className={`note ${urgent ? 'crit' : 'warn'}`} role="status">
      <span>
        <b>
          {missing.length} đơn chưa vào kế hoạch này{urgent > 0 && `, có ${urgent} đơn Khẩn`}
        </b>
        : {taskNames(missing)}.{edited && ' Kế hoạch đã chỉnh tay nên hệ thống giữ nguyên; lập lại thì phần chỉnh tay sẽ mất.'}
      </span>
      <button type="button" className="btn sm" onClick={onRedo} disabled={paused}>
        <RotateCcw size={14} />
        Lập lại với đơn mới
      </button>
    </div>
  )
}

export function PlanView({ plan, missing = [], canEdit, paused = false, actions }) {
  const fullByRobot = Object.fromEntries(plan.trips.map((t) => [t.robotId, { used: t.tasks.length, slots: t.slots }]))
  return (
    <section className="planbox" aria-label="Kế hoạch đề xuất">
      <div className="planbar top">
        <div style={{ minWidth: 0 }}>
          <b>Kế hoạch đề xuất</b>{' '}
          <span className="muted" style={{ fontSize: 13 }}>
            · {plan.auto ? 'tự soạn' : 'lập'} lúc {plan.createdAt}
          </span>
          <div className="muted" style={{ fontSize: 12.5 }}>
            {plan.trips.length} chuyến · {plan.tasksCount} nhiệm vụ
            {plan.waiting.length > 0 && ` · ${plan.waiting.length} chờ đợt sau`}
            {plan.lateCount > 0 && (
              <>
                {' · '}
                <b style={{ color: 'var(--crit)' }}>{plan.lateCount} đơn trễ</b>
              </>
            )}
            {plan.adjust > 0 && ` · chỉnh tay ${plan.adjust} lần`}
          </div>
        </div>
        {canEdit && (
          <div className="actions">
            <button type="button" className="btn" onClick={actions.discard}>
              <Trash2 size={14} />
              Bỏ
            </button>
            <button type="button" className="btn" onClick={actions.create} disabled={paused}>
              <RotateCcw size={14} />
              Lập lại
            </button>
            <button type="button" className="btn pri" onClick={actions.askRelease} disabled={!plan.trips.length || paused}>
              <Send size={14} />
              Phát lệnh ({plan.trips.length})
            </button>
          </div>
        )}
      </div>

      {canEdit && missing.length > 0 && <MissingNote missing={missing} edited={plan.adjust > 0} paused={paused} onRedo={actions.create} />}
      {plan.source === 'FALLBACK' && (
        <div className="note warn">
          <span>
            <b>Đang dùng thuật toán dự phòng</b> do AI không phản hồi — mỗi chuyến 1 đơn theo thứ tự ưu tiên.
          </span>
        </div>
      )}
      {plan.auto && !missing.length && (
        <div className="note">
          <span>
            <b>Tự soạn sẵn</b> vì {plan.why.replace('Tự soạn vì ', '')}. Bấm <b>Phát lệnh</b> để cho robot chạy.
          </span>
        </div>
      )}

      {plan.trips.length > 0 ? (
        <>
          <Comparison plan={plan} />
          <LateTable plan={plan} canEdit={canEdit} actions={actions} />
          <div className="grid gtrip">
            {plan.trips.map((t, i) => (
              <TripCard key={t.robotId} trip={t} index={i} canEdit={canEdit} fullByRobot={fullByRobot} actions={actions} />
            ))}
          </div>
        </>
      ) : (
        <div className="note warn">
          <span>
            <b>Chưa có robot rảnh và đủ pin</b> cho {plan.waiting.length} nhiệm vụ. Hệ thống sẽ tự soạn lại khi có robot về trạm.
          </span>
        </div>
      )}

      {plan.waiting.length > 0 && (
        <div className="card">
          <h2>Chờ đợt sau ({plan.waiting.length})</h2>
          {plan.waiting.map((x) => (
            <div key={x.id} className="actions" style={{ padding: '5px 0', borderTop: '1px dashed var(--line)' }}>
              <PriorityChip priority={x.priority} /> <b>{x.departmentName}</b> <span className="mono muted">{x.id}</span>{' '}
              <span className="muted" style={{ fontSize: 13 }}>
                {x.itemText} · dự kiến {x.eta}
              </span>{' '}
              <DueChip due={x.due} />
              {canEdit && <MoveSelect taskId={x.id} targets={x.targets} fullByRobot={fullByRobot} placeholder="Giao cho…" onMove={actions.moveTask} />}
            </div>
          ))}
        </div>
      )}

      {plan.busy.length > 0 && (
        <div className="card">
          <h2>Robot đang bận ({plan.busy.length})</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {plan.busy.map((r) => (
              <div key={r.id} className="stat-pill" style={{ borderRadius: 10 }}>
                <RobotTag color={r.color} label={r.id} />
                <Chip tone={r.stateTone}>{r.stateLabel}</Chip>
                <span className="muted" style={{ fontSize: 12 }}>{r.availableAt ? `rảnh ~${r.availableAt}` : 'chưa sẵn sàng'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
