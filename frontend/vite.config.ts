import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // `npm run phone` serves HTTPS, which phones require before they will share GPS.
    mode === 'phone' && basicSsl(),
  ],
  server: { proxy: { '/api': 'http://127.0.0.1:4000', '/ai': { target: 'http://127.0.0.1:8000', rewrite: path => path.replace(/^\/ai/, '') } } },
}))
