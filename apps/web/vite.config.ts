import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'vite'
export default defineConfig({
  base: process.env.BASE_PATH || './',
  plugins: [
    react(),
    tailwind(),
    {
      name: 'hamomo-availability',
      configureServer(server) {
        server.middlewares.use('/api/health', async (_req, res) => {
          res.setHeader('Content-Type', 'application/json')
          try {
            const status = await fetch('http://127.0.0.1:4100/api/health', {
              signal: AbortSignal.timeout(1500),
            })
            res.end(JSON.stringify(await status.json()))
          } catch {
            res.end(JSON.stringify({ status: 'offline' }))
          }
        })
      },
    },
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules\/(react-dom|react|scheduler)\//, priority: 30 },
            {
              name: 'motion',
              test: /node_modules\/(framer-motion|motion-dom|motion-utils)\//,
              priority: 20,
            },
            {
              name: 'contracts',
              // The chunk initializes schemas at import time, so configure
              // the no-eval validator in this chunk, before the first schema.
              test: /(?:apps\/web\/src\/noEval|packages\/shared\/src\/(?:domain|personas\/(?:language|generator)|missions\/(?:contracts|spec)|simulator\/types))\.ts$/,
              priority: 15,
            },
            { name: 'projection', test: /packages\/shared\/src\/society\//, priority: 10 },
            { name: 'schema', test: /node_modules\/zod\// },
          ],
        },
      },
    },
  },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:4100' } },
})
