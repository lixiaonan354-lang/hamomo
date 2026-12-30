import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// The owner entry is only served by the standalone server. Keep it out of
// Pages, the offline demo and the normal application dependency graph.
export default defineConfig({
  root: fileURLToPath(new URL('./src/owner/', import.meta.url)),
  envDir: false,
  build: {
    outDir: fileURLToPath(new URL('../server/dist/owner/', import.meta.url)),
    emptyOutDir: true,
    assetsDir: 'entry',
    modulePreload: false,
  },
})
