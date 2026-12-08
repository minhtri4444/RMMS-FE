import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { ROLE_LABEL } from '../../../constants/roles'
import { ConfirmModal, TempPasswordModal, UserFormModal } from '../components/UserModals'

function ResetRequests({ onReset }) {
  const run = useCommand()
  const requests = useResource('users.resetRequests').data
  if (!requests || !requests.items.length) return null
  return (
    <div className="card" style={{ borderColor: 'var(--warn)' }}>
      <h2>
        Yêu cầu đặt lại mật khẩu <span className="badge">{requests.items.length}</span>
      </h2>
      <div className="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Mã</th>
              <th>Gửi lúc</th>
              <th>Người dùng</th>
              <th>Vai trò</th>
              <th>Ghi chú</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {requests.items.map((r) => (
              <tr key={r.id}>
                <td className="mono">{r.id}</td>
                <td className="nw">{r.requestedAt}</td>
                <td className="nw">
                  {r.fullName} <span className="mono muted">{r.userId}</span>
                </td>
                <td className="nw">
                  {ROLE_LABEL[r.role]}
                  {r.floorName ? ` · ${r.floorName}` : ''}
                </td>
                <td>{r.note || '—'}</td>
                <td>
                  <div className="t-act">
                    <button type="button" className="btn sm pri" onClick={() => onReset({ id: r.userId, username: r.userId, fullName: r.fullName, role: r.role })}>
                      Đặt lại
                    </button>
                    <button type="button" className="btn sm" onClick={() => run('users.rejectResetRequest', { id: r.id }).catch(() => {})}>
                      Từ chối
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function UsersPage() {
  const run = useCommand()
  const [role, setRole] = useState('all')
  const users = useResource('users')
  const [modal, setModal] = useState(null)
  const close = () => setModal(null)

  const resetPassword = async (user) => {
    const result = await run('users.resetPassword', { id: user.id }, { silent: true })
    setModal({ kind: 'temp', result, reason: 'reset' })
  }
  const remove = async (user) => {
    await run('users.remove', { id: user.id }, { silent: true })
    close()
  }

  return (
    <>
      <PageHeader
        screen="users"
        actions={
          <button type="button" className="btn pri" onClick={() => setModal({ kind: 'create' })}>
            <UserPlus size={15} />
            Thêm người dùng
          </button>
        }
      >
        Quản lý tài khoản nội bộ: tạo tài khoản kèm mật khẩu tạm, đặt lại mật khẩu, khoá hoặc xoá tài khoản.
      </PageHeader>

      <Resource state={users}>
        {(data) => {
          const list = data.items.filter((u) => role === 'all' || u.role === role)
          return (
            <>
              <div className="kpis">
                {data.counts.map((c) => (
                  <Kpi key={c.role} label={ROLE_LABEL[c.role]} value={c.active} sub={`${c.total} tài khoản${c.locked ? ` · ${c.locked} khoá` : ''}`} />
                ))}
              </div>

              <ResetRequests onReset={(user) => setModal({ kind: 'reset', user })} />

              <div className="tabs">
                <button type="button" className={role === 'all' ? 'on' : ''} onClick={() => setRole('all')}>
                  Tất cả<span className="tab-n">{data.total}</span>
                </button>
                {data.counts.map((c) => (
                  <button key={c.role} type="button" className={role === c.role ? 'on' : ''} onClick={() => setRole(c.role)}>
                    {ROLE_LABEL[c.role]}<span className="tab-n">{c.total}</span>
                  </button>
                ))}
              </div>

              <div className="card tbl-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Người dùng</th>
                      <th>Vai trò</th>
                      <th>Tầng</th>
                      <th>Trạng thái</th>
                      <th>Đăng nhập gần nhất</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((u) => (
                      <tr key={u.id}>
                        <td className="nw">
                          <b>{u.fullName}</b> {u.isMe && <Chip tone="accent" plain>bạn</Chip>}{' '}
                          {u.fixed && <Chip plain title="Tài khoản Administrator mặc định">cố định</Chip>}
                          <div className="mono muted" style={{ fontSize: 12 }}>{u.username}</div>
                        </td>
                        <td><Chip plain>{ROLE_LABEL[u.role]}</Chip></td>
                        <td className="nw">{u.role === 'OPERATOR' ? u.floorName || 'Chưa gán' : <span className="muted">Mọi tầng</span>}</td>
                        <td>
                          {u.active ? <Chip tone="ok">Hoạt động</Chip> : <Chip>Đã khoá</Chip>}{' '}
                          {u.mustChangePassword && <Chip tone="warn" plain>Chờ đổi MK</Chip>}{' '}
                          {u.hasOpenResetRequest && <Chip tone="warn" plain>Yêu cầu đặt lại</Chip>}
                        </td>
                        <td className="muted nw">{u.lastLogin || '—'}</td>
                        <td>
                          <div className="t-act">
                            <button type="button" className="btn sm" onClick={() => setModal({ kind: 'edit', user: u })}>
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="btn sm"
                              disabled={u.isMe}
                              title={u.isMe ? 'Dùng nút Đổi mật khẩu trên thanh công cụ' : undefined}
                              onClick={() => setModal({ kind: 'reset', user: u })}
                            >
                              Đặt lại MK
                            </button>
                            <button
                              type="button"
                              className="btn sm"
                              disabled={!!u.protectedReason}
                              title={u.protectedReason || undefined}
                              onClick={() => run('users.setActive', { id: u.id, active: !u.active }).catch(() => {})}
                            >
                              {u.active ? 'Khoá' : 'Mở khoá'}
                            </button>
                            <button type="button" className="btn sm danger" disabled={!!u.protectedReason} title={u.protectedReason || undefined} onClick={() => setModal({ kind: 'delete', user: u })}>
                              Xoá
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!list.length && (
                      <tr>
                        <td colSpan="6" className="muted">Không có tài khoản.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <details className="card">
                <summary>
                  <b>Phân quyền theo vai trò</b> <span className="muted">(xem chi tiết phạm vi của từng vai trò)</span>
                </summary>
                <div className="grid g2" style={{ gap: 12, marginTop: 12 }}>
                  {data.permissions.map((p) => (
                    <div key={p.role} className="mini">
                      <b style={{ fontSize: 14 }}>{ROLE_LABEL[p.role]}</b>
                      <ul className="plain">
                        {p.items.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
            </>
          )
        }}
      </Resource>

      {modal?.kind === 'create' && <UserFormModal onClose={close} onCreated={(result) => setModal({ kind: 'temp', result, reason: 'new' })} />}
      {modal?.kind === 'edit' && <UserFormModal user={modal.user} onClose={close} />}
      {modal?.kind === 'temp' && <TempPasswordModal result={modal.result} reason={modal.reason} onClose={close} />}
      {modal?.kind === 'reset' && (
        <ConfirmModal title={`Đặt lại mật khẩu của ${modal.user.username}?`} confirmLabel="Đặt lại mật khẩu" onConfirm={() => resetPassword(modal.user)} onClose={close}>
          <p style={{ margin: 0 }}>
            {modal.user.fullName} · {ROLE_LABEL[modal.user.role]}. Mật khẩu cũ sẽ hết hiệu lực ngay và hệ thống cấp mật khẩu tạm mới (hiện một lần).
          </p>
        </ConfirmModal>
      )}
      {modal?.kind === 'delete' && (
        <ConfirmModal title={`Xoá tài khoản ${modal.user.username}?`} confirmLabel="Xoá tài khoản" danger onConfirm={() => remove(modal.user)} onClose={close}>
          <p style={{ margin: 0 }}>
            {modal.user.fullName} · {ROLE_LABEL[modal.user.role]}. Không thể khôi phục sau khi xoá; nhật ký cũ vẫn được giữ.
          </p>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Muốn tạm dừng đăng nhập? Chọn “Khoá” để có thể mở lại sau.
          </p>
        </ConfirmModal>
      )}
    </>
  )
}
