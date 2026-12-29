import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'vite'
export default defineConfig({
  base: process.env.BASE_PATH || './',
  plugins: [react(), tailwind()],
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
            { name: 'schema', test: /node_modules\/zod\// },
          ],
        },
      },
    },
  },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:4100' } },
})
