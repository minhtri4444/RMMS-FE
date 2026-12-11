import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { OperatorFlowBar } from './OperatorFlowBar'
import { ChangePasswordModal } from '../../features/auth/components/ChangePasswordModal'

export function AppShell() {
  const [changingPassword, setChangingPassword] = useState(false)
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <Topbar onChangePassword={() => setChangingPassword(true)} />
        <OperatorFlowBar />
        <div className="content">
          <Outlet />
        </div>
      </main>
      {changingPassword && <ChangePasswordModal onClose={() => setChangingPassword(false)} />}
    </div>
  )
}
