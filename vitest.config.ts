import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: { include: ['{packages,apps}/*/src/**/*.test.{ts,tsx}'], restoreMocks: true, maxWorkers: 3 },
})
