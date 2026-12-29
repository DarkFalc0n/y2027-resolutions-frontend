import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: ['boards.pratyay.dev', 'localhost', '127.0.0.1'],
  },
})
