/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// AWS Amplify (Gen 3) injects AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY into the
// build for every environment (preview and production). Both values are safe to ship to the
// browser: the key only grants the `anon` role and every query is filtered by row level security.
// When they are absent (local checkout, guest demo) PostmarkGap runs in guest mode on localStorage.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendUrl = process.env.AMPLIFY_BACKEND_URL ?? env.AMPLIFY_BACKEND_URL ?? ''
  const publishableKey =
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''
  return {
    plugins: [react()],
    define: {
      __AMPLIFY_BACKEND_URL__: JSON.stringify(backendUrl),
      __AMPLIFY_BACKEND_PUBLISHABLE_KEY__: JSON.stringify(publishableKey),
    },
    build: {
      target: 'es2022',
      sourcemap: false,
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})
