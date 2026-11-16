import { Chip, DueChip, PriorityChip, RobotTag } from '../../../components/ui/Chips'
import { PRIORITIES, PRIORITY_LABEL } from '../../../constants/roles'
import { formatKg } from '../../../utils/format'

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

// Chọn robot khác cho một đơn. value luôn rỗng: chọn xong là gửi lệnh.
function MoveSelect({ taskId, targets, placeholder, allowWait, onMove }) {
  return (
    <select className="btn sm" aria-label={`${placeholder} ${taskId}`} value="" onChange={(e) => e.target.value && onMove(taskId, e.target.value === '__wait' ? null : e.target.value)}>
      <option value="">{placeholder}</option>
      {targets.map((id) => (
        <option key={id} value={id}>
          → {id}
        </option>
      ))}
      {allowWait && <option value="__wait">→ Để chờ</option>}
    </select>
  )
}

function TripCard({ trip, index, canEdit, actions }) {
  return (
    <div className="trip">
      <div className="trip-h">
        <div>
          <b>Chuyến {index + 1}</b> <RobotTag color={trip.color} label={trip.robotId} />{' '}
          <span className="muted">
            · {trip.floor} · pin {trip.battery}%
          </span>
        </div>
        <div className="slots" title={`${trip.tasks.length}/${trip.slots} ngăn`}>
          {Array.from({ length: trip.slots }, (_, k) => (
            <i key={k} className={k < trip.tasks.length ? 'f' : ''} />
          ))}
        </div>
      </div>
      <div className="muted" style={{ fontSize: 12.5 }}>
        {trip.tasks.length}/{trip.slots} ngăn · {formatKg(trip.weightKg)} / {trip.payloadKg} kg · {trip.distance} m · về trạm lúc {trip.back}
      </div>
      <div className="seq">
        <div className="s">
          <span className="n">L</span>
          <span>
            Lấy hàng tại <b>{trip.pickupName}</b>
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
                {x.deadline ? ` · hạn ${x.deadline}` : ''} · dự kiến {x.eta}
              </span>
            </span>
            <span className="actions" style={{ gridColumn: 2 }}>
              <DueChip due={x.due} />
              {canEdit && (
                <>
                  <PrioritySelect task={x} onChange={actions.setPriority} />
                  <MoveSelect taskId={x.id} targets={trip.moveTargets} placeholder="Chuyển…" allowWait onMove={actions.moveTask} />
                </>
              )}
            </span>
          </div>
        ))}
        <div className="s">
          <span className="n">↩</span>
          <span className="muted">Về trạm sạc {trip.homeName}</span>
          <span />
        </div>
      </div>
      {canEdit && (
        <div className="actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn sm" onClick={() => actions.dropTrip(trip.robotId)}>
            Bỏ chuyến này
          </button>
        </div>
      )}
    </div>
  )
}

function Comparison({ plan }) {
  const cell = (win, label, value, base) => (
    <div className={win ? 'win' : ''}>
      <span className="muted">{label}</span>
      <b>
        {value}{' '}
        {base != null && (
          <span className="muted" style={{ fontSize: 13 }}>
            / {base}
          </span>
        )}
      </b>
    </div>
  )
  return (
    <div className="card">
      <h2>So sánh: {plan.source === 'AI' ? 'AI' : 'thuật toán dự phòng'} với xếp theo thứ tự nhập</h2>
      <div className="cmp">
        {cell(plan.lateCount < plan.baseLateCount, 'Số đơn sẽ trễ', plan.lateCount, plan.baseLateCount)}
        {cell(plan.late < plan.baseLate, 'Phút trễ × trọng số ưu tiên', plan.late.toFixed(1), plan.baseLate.toFixed(1))}
        {cell(plan.distance < plan.baseDistance - 1, 'Tổng quãng đường', `${plan.distance} m`, `${plan.baseDistance} m`)}
        {cell(false, 'Chuyến cuối về trạm', plan.finish, null)}
      </div>
      <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>
        Số bên trái là kế hoạch này, bên phải là xếp theo thứ tự nhập. Dừng {plan.stopSeconds} s mỗi điểm.
      </p>
    </div>
  )
}

function LateTable({ plan, canEdit, actions }) {
  if (!plan.lateCount)
    return plan.tasksCount ? (
      <div className="note ok">Mọi đơn có hạn đều kịp với kế hoạch này.</div>
    ) : null
  return (
    <div className="card" style={{ borderColor: 'var(--crit)' }}>
      <h2 style={{ color: 'var(--crit)' }}>{plan.lateCount} đơn không thể kịp hạn với số robot hiện có</h2>
      <p className="muted" style={{ margin: '0 0 8px' }}>
        AI để đơn <b>Thường</b> chịu trễ trước, giữ đúng hạn cho đơn Khẩn và Cao. Operator có thể chấp nhận (rồi gọi báo khoa) hoặc nâng ưu tiên một đơn để AI tính
        lại.
      </p>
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
                <td className="num">{x.deadline}</td>
                <td className="num">{x.eta}</td>
                <td>
                  <Chip tone="crit" plain>{x.lateMinutes}'</Chip>
                </td>
                <td>{x.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/**
 * Kế hoạch đề xuất (các chuyến PLANNED). canEdit: Operator được chỉnh và phát lệnh.
 * actions: { create, discard, askRelease, moveTask, setPriority, dropTrip }
 */
export function PlanView({ plan, canEdit, actions }) {
  return (
    <section className="planbox" aria-label="Kế hoạch đề xuất">
      <div className="planbar top">
        <div style={{ minWidth: 0 }}>
          <b>Kế hoạch đề xuất</b>{' '}
          <span className="muted">
            · {plan.auto ? 'hệ thống tự soạn' : 'lập'} lúc {plan.createdAt}
          </span>
          <div className="muted" style={{ fontSize: 12.5 }}>
            {plan.trips.length} chuyến · {plan.tasksCount} nhiệm vụ
            {plan.waiting.length > 0 && ` · ${plan.waiting.length} chờ chuyến sau`}
            {plan.lateCount > 0 && (
              <>
                {' · '}
                <b style={{ color: 'var(--crit)' }}>{plan.lateCount} đơn sẽ trễ</b>
              </>
            )}
            {plan.adjust > 0 && ` · đã chỉnh tay ${plan.adjust} lần`}
          </div>
        </div>
        {canEdit && (
          <div className="actions">
            <button type="button" className="btn" onClick={actions.discard}>Bỏ kế hoạch</button>
            <button type="button" className="btn" onClick={actions.create}>Lập lại</button>
            <button type="button" className="btn pri" onClick={actions.askRelease} disabled={!plan.trips.length}>
              Phát lệnh {plan.trips.length} chuyến
            </button>
          </div>
        )}
      </div>

      {plan.source === 'FALLBACK' && (
        <div className="note warn">
          <b>AI dispatcher không phản hồi</b>, kế hoạch dùng thuật toán dự phòng: mỗi chuyến chở 1 đơn, lấy đơn theo điểm ưu tiên từ cao xuống, robot rảnh gần điểm
          lấy nhất nhận trước (BR-15). Đơn chưa có robot chờ lượt sau.
        </div>
      )}
      {plan.auto && (
        <div className="note">
          <b>Kế hoạch này do hệ thống tự soạn</b> vì {plan.why.replace('Tự soạn vì ', '')} trong khi còn đơn chờ. Robot chưa chạy cho tới khi Operator bấm Phát lệnh.
        </div>
      )}

      {plan.trips.length > 0 ? (
        <>
          <Comparison plan={plan} />
          <LateTable plan={plan} canEdit={canEdit} actions={actions} />
          <div className="grid gtrip">
            {plan.trips.map((t, i) => (
              <TripCard key={t.robotId} trip={t} index={i} canEdit={canEdit} actions={actions} />
            ))}
          </div>
        </>
      ) : (
        <div className="note warn">
          <b>Chưa có robot rảnh</b> để nhận {plan.waiting.length} nhiệm vụ. Không cần làm gì: khi một robot về trạm, hệ thống tự soạn kế hoạch và báo Operator (C5).
        </div>
      )}

      {plan.waiting.length > 0 && (
        <div className="card">
          <h2>Chờ chuyến sau ({plan.waiting.length})</h2>
          <p className="muted" style={{ margin: '0 0 8px' }}>
            Không còn ngăn trống trên robot đúng loại, cùng tầng, đủ pin (BR-12, BR-13). Sẽ được xếp ở lần điều phối sau.
          </p>
          {plan.waiting.map((x) => (
            <div key={x.id} className="actions" style={{ padding: '4px 0' }}>
              <PriorityChip priority={x.priority} /> <b>{x.departmentName}</b> <span className="mono muted">{x.id}</span>{' '}
              <span className="muted">
                {x.itemText} · dự kiến {x.eta}
              </span>{' '}
              <DueChip due={x.due} />
              {canEdit && <MoveSelect taskId={x.id} targets={x.targets} placeholder="Giao cho…" onMove={actions.moveTask} />}
            </div>
          ))}
        </div>
      )}

      {plan.busy.length > 0 && (
        <div className="card">
          <h2>Robot đang bận (không có trong kế hoạch này)</h2>
          {plan.busy.map((r) => (
            <div key={r.id} className="actions" style={{ padding: '3px 0' }}>
              <RobotTag color={r.color} label={r.id} /> <Chip tone={r.stateTone}>{r.stateLabel}</Chip>{' '}
              <span className="muted">{r.availableAt ? `dự kiến rảnh lúc ${r.availableAt}` : 'chưa dùng được'}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
