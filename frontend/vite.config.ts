import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  // Dev only: the browser calls /api on the Vite server, which forwards it to the backend (no CORS needed).
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:8000'
  const proxy = {
    '/api': { target: apiTarget, changeOrigin: true },
    '/health': { target: apiTarget, changeOrigin: true },
  }

  return {
    plugins: [react(), tailwindcss()],
    server: { host: '0.0.0.0', port: 3000, strictPort: true, watch: { usePolling: true }, proxy },
    preview: { host: '0.0.0.0', port: 3000, strictPort: true, proxy },
  }
})
