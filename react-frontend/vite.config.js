import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/full_front/' : '/',
  devtools: {
    apply: 'serve',
  },
  plugins: [react()],
})
