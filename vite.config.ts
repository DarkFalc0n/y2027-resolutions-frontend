import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const configDir = fileURLToPath(new URL('.', import.meta.url))
const DEFAULT_API_PROXY_TARGET = 'http://localhost:3000'

function normalizeProxyTarget(value: string | undefined): string {
  const target = value?.trim()
  if (!target) return DEFAULT_API_PROXY_TARGET

  let url: URL
  try {
    url = new URL(target)
  } catch {
    throw new Error(
      `API_PROXY_TARGET must be an absolute URL (for example http://localhost:3000), received "${target}".`,
    )
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`API_PROXY_TARGET must use http:// or https://, received "${target}".`)
  }

  return target.replace(/\/+$/, '')
}

export default defineConfig(({ mode }) => {
  // Load .env files from the directory containing this config (not process.cwd())
  // so production builds/previews find .env.production regardless of where the
  // process was started. Runtime environment variables take precedence.
  const fileEnv = loadEnv(mode, configDir, '')
  const runtimeTarget = process.env.API_PROXY_TARGET?.trim()
  const apiTarget = normalizeProxyTarget(runtimeTarget || fileEnv.API_PROXY_TARGET)
  const proxy = {
    '/api': {
      target: apiTarget,
      changeOrigin: true,
    },
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy,
    },
    preview: {
      host: true,
      port: 4173,
      allowedHosts: ['boards.pratyay.dev', 'localhost', '127.0.0.1'],
      proxy,
    },
  }
})
