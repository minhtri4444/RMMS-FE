import { Modal, ModalFooter } from '../../../components/ui/Modal'

export function ReleaseModal({ plan, busy, onClose, onConfirm }) {
  return (
    <Modal title={`Phát lệnh ${plan.trips.length} chuyến?`} onClose={onClose}>
      <div className="seq">
        {plan.trips.map((t) => (
          <div key={t.robotId} className="s">
            <span className="n">{t.tasks.length}</span>
            <span>
              <b>{t.robotId}</b> · lấy ở {t.pickupName} → {t.tasks.map((x) => x.departmentName).join(' → ')}
            </span>
            <span />
          </div>
        ))}
      </div>
      {plan.lateCount > 0 && <div className="note warn">{plan.lateCount} đơn sẽ trễ hạn. Phát lệnh nghĩa là Operator chấp nhận việc này.</div>}
      <p className="muted" style={{ margin: 0 }}>
        Mỗi robot nhận một lệnh MQTT <span className="mono">rmms/v1/&lt;robot&gt;/order</span>. Hệ thống kiểm tra lại robot ngay lúc phát. Sau khi phát lệnh, kế hoạch
        chỉ đổi được qua xử lý sự cố (BR-14).
      </p>
      <ModalFooter onClose={onClose} onSubmit={onConfirm} submitLabel="Phát lệnh" closeLabel="Quay lại" busy={busy} />
    </Modal>
  )
}
