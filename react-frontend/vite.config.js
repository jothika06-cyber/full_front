import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/full_front/',
  devtools: {
    apply: 'serve',
  },
  plugins: [react()],
})
