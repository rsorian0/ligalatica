import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import os from 'os'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  cacheDir: path.join(os.tmpdir(), 'ligalatica-vite-cache'),
  build: {
    emptyOutDir: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.{js,jsx,ts,tsx}'],
    globals: true,
  },
})
