import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Use relative paths so dist/index.html can work when opened directly.
  base: '',
  plugins: [react()],
})
