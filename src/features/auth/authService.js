import { api } from '../../services/api/apiClient'

export const authService = {
  login: (username, password) => api.post('/auth/login', { username, password }),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  changePassword: (currentPassword, newPassword) => api.post('/auth/change-password', { currentPassword, newPassword }),
  forgotPassword: (username, note) => api.post('/auth/forgot-password', { username, note }),
  passwordRules: () => api.get('/auth/password-rules'),
}
