import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import os from 'os'
import path from 'path'
import fs from 'fs'

// ── Plugin: auto-versiona o Service Worker no build ───────────────────────────
// Substitui `const CACHE_VERSION = <qualquer número>` pelo timestamp do build
// em base-36 (ex: 'lzr8k4q'), eliminando a necessidade de incrementar manualmente.
// Roda apenas em modo build (não afeta o dev server).
function autoVersionSW() {
  return {
    name: 'ligalatica-auto-version-sw',
    apply: 'build',
    closeBundle() {
      const swPath = path.resolve(__dirname, 'dist/sw.js')
      if (!fs.existsSync(swPath)) return
      const version = Date.now().toString(36)
      let content = fs.readFileSync(swPath, 'utf8')
      // Substitui o número da versão — suporta tanto número quanto string
      content = content.replace(
        /const CACHE_VERSION\s*=\s*(?:\d+|'[^']*'|"[^"]*")/,
        `const CACHE_VERSION = '${version}'`
      )
      fs.writeFileSync(swPath, content)
      console.log(`\x1b[36m[sw]\x1b[0m CACHE_VERSION → '${version}'`)
    },
  }
}

export default defineConfig({
  plugins: [react(), autoVersionSW()],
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
