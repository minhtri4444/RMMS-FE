import { defineCommand } from '../../store/commands'
import { authService } from './authService'
import { tokenStore } from '../../services/api/tokenStore'

defineCommand('auth.forgotPassword', { run: ({ username, note }) => authService.forgotPassword(username, note) })

defineCommand('auth.changePassword', {
  run: async ({ currentPassword, newPassword }) => {
    const res = await authService.changePassword(currentPassword, newPassword)
    tokenStore.set(res.accessToken, res.refreshToken)
    return res
  },
  success: 'Đã đổi mật khẩu',
})
