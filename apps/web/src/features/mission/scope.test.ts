import { it, expect } from 'vitest'
import type { LoadMetrics } from '@hamomo/shared'
import { trace, tracks } from './scope'
const row = (second: number, qps = 0): LoadMetrics => ({
  second,
  qps,
  p50Ms: 0,
  p95Ms: 200,
  p99Ms: 300,
  activeVUs: 10,
  throughputKBps: 100,
  errorRate: 0.05,
  bandwidthUtilizationPct: 10,
  breaking: false,
})
it('normalizes chart channels independently without changing raw samples', () => {
  const rows = [row(1, 15), row(2, 30)]
  expect(trace(rows)).toEqual([
    { second: 1, x: 0, values: [0.5, 1, 1, 0.5] },
    { second: 2, x: 1, values: [1, 1, 1, 0.5] },
  ])
  expect(rows[0]?.qps).toBe(15)
  expect(trace([row(1)])[0]).toMatchObject({ x: 0, values: [0, 1, 1, 0.5] })
  expect(trace([])).toEqual([])
})
it('holds the same source sample as a three-minute rolling chart evicts the oldest point', () => {
  const raw = Array.from({ length: 181 }, (_, i) => row(i + 1, i))
  const prior = trace(raw.slice(0, -1))
  const incoming = trace(raw.slice(1))
  const from = tracks(prior, incoming)
  expect(from[0]).toBe(prior[1])
  expect(from[179]).toBe(prior[179])
  expect(tracks([], incoming)).toEqual(incoming)
})
