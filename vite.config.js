import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  // VITE_USE_MOCK=false: chuyển API và SignalR sang backend .NET
  server: {
    proxy: {
      '/api': { target: 'http://localhost:5224', changeOrigin: true },
      '/hubs': { target: 'http://localhost:5224', changeOrigin: true, ws: true },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // npm run test:coverage: đo trên toàn bộ src (trừ code cũ, mock, file test), không chỉ những file đã có test
  test: {
    coverage: {
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/legacy/**', 'src/mocks/**', 'src/**/*.test.*'],
    },
  },
})
