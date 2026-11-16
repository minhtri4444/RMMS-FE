import axios from 'axios'
import { tokenStore } from './tokenStore'

// Dùng khi VITE_USE_MOCK=false. Đường dẫn gốc theo "Danh sách API backend": /api/v1
export const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 15000,
})

axiosClient.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
