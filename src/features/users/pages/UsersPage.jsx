import { useState } from 'react'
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
      <p className="muted" style={{ fontSize: 13, margin: '0 0 8px' }}>
        Người dùng gửi từ màn “Quên mật khẩu”. Xác minh đúng người (gặp trực tiếp hoặc gọi nội bộ) rồi mới đặt lại; không chắc thì từ chối.
      </p>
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
                      Đặt lại mật khẩu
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
  // { kind: 'create' | 'edit' | 'reset' | 'delete' | 'temp', user?, result?, reason? }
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
            Thêm người dùng
          </button>
        }
      >
        Hệ thống nội bộ nên không có đăng ký: Administrator tạo tài khoản và cấp mật khẩu tạm, người dùng phải đổi mật khẩu ở lần đăng nhập đầu. Quên mật khẩu thì người
        dùng gửi yêu cầu từ màn đăng nhập, Administrator đặt lại ở đây. Khoá để tạm dừng đăng nhập, xoá để gỡ hẳn tài khoản; nhật ký cũ vẫn giữ tên người thao tác.
      </PageHeader>

      <Resource state={users}>
        {(data) => {
          const list = data.items.filter((u) => role === 'all' || u.role === role)
          return (
            <>
              <div className="kpis">
                {data.counts.map((c) => (
                  <Kpi key={c.role} label={ROLE_LABEL[c.role]} value={c.active} sub={`${c.total} tài khoản${c.locked ? ` · ${c.locked} đã khoá` : ''}`} />
                ))}
              </div>

              <ResetRequests onReset={(user) => setModal({ kind: 'reset', user })} />

              <div className="tabs">
                <button type="button" className={role === 'all' ? 'on' : ''} onClick={() => setRole('all')}>
                  Tất cả <span className="muted">{data.total}</span>
                </button>
                {data.counts.map((c) => (
                  <button key={c.role} type="button" className={role === c.role ? 'on' : ''} onClick={() => setRole(c.role)}>
                    {ROLE_LABEL[c.role]} <span className="muted">{c.total}</span>
                  </button>
                ))}
              </div>

              <div className="card tbl-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Họ tên</th>
                      <th>Tên đăng nhập</th>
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
                          {u.fullName} {u.isMe && <Chip tone="accent" plain>bạn</Chip>}{' '}
                          {u.fixed && (
                            <Chip plain title="Tài khoản Administrator có sẵn của hệ thống: không xoá, khoá hay đổi vai trò được">
                              cố định
                            </Chip>
                          )}
                        </td>
                        <td className="mono">{u.username}</td>
                        <td>
                          <Chip plain>{ROLE_LABEL[u.role]}</Chip>
                        </td>
                        <td className="nw">{u.role === 'OPERATOR' ? u.floorName || 'Chưa gán' : <span className="muted">Mọi tầng</span>}</td>
                        <td>
                          {u.active ? <Chip tone="ok">Hoạt động</Chip> : <Chip>Đã khoá</Chip>}{' '}
                          {u.mustChangePassword && (
                            <Chip tone="warn" plain title="Đang dùng mật khẩu tạm, phải đổi ở lần đăng nhập tới">
                              Chờ đổi mật khẩu
                            </Chip>
                          )}{' '}
                          {u.hasOpenResetRequest && <Chip tone="warn" plain>Yêu cầu đặt lại</Chip>}
                        </td>
                        <td className="muted">{u.lastLogin || '—'}</td>
                        <td>
                          <div className="t-act">
                            <button type="button" className="btn sm" onClick={() => setModal({ kind: 'edit', user: u })}>
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="btn sm"
                              disabled={u.isMe}
                              title={u.isMe ? 'Tài khoản của bạn: dùng “Đổi mật khẩu” ở góc trên bên phải' : undefined}
                              onClick={() => setModal({ kind: 'reset', user: u })}
                            >
                              Đặt lại mật khẩu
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
                        <td colSpan="7" className="muted">Không có tài khoản.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="card">
                <h2>Quyền theo vai trò</h2>
                <div className="grid g2" style={{ gap: 12 }}>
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
                <p className="muted" style={{ fontSize: 12.5, margin: '10px 0 0' }}>
                  Mỗi Operator gắn một tầng và chỉ thấy tầng đó; Supervisor và Administrator thấy mọi tầng. Supervisor chỉ xem, không có quyền vận hành (BR-30). Hệ thống có
                  đúng một tài khoản Administrator cố định, có sẵn khi cài đặt; các tài khoản Operator và Supervisor do Administrator tạo, không có đăng ký.
                </p>
              </div>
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
            {modal.user.fullName} · {ROLE_LABEL[modal.user.role]}. Mật khẩu hiện tại hết hiệu lực ngay. Hệ thống sinh một mật khẩu tạm mới, hiện một lần cho bạn; người dùng
            phải đổi mật khẩu ở lần đăng nhập tới.
          </p>
        </ConfirmModal>
      )}
      {modal?.kind === 'delete' && (
        <ConfirmModal title={`Xoá tài khoản ${modal.user.username}?`} confirmLabel="Xoá tài khoản" danger onConfirm={() => remove(modal.user)} onClose={close}>
          <p style={{ margin: 0 }}>
            {modal.user.fullName} · {ROLE_LABEL[modal.user.role]}. Tài khoản không đăng nhập được nữa và không khôi phục được. Nhật ký của người này vẫn được giữ.
          </p>
          <p className="muted" style={{ margin: 0 }}>
            Chỉ muốn tạm dừng? Dùng “Khoá”, sau này mở lại được.
          </p>
        </ConfirmModal>
      )}
    </>
  )
}
