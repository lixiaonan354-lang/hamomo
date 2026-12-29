import { expect, it } from 'vitest'
import { advance, makeReport, scenarioConfig } from './contracts'
import { parseSpec } from './spec'
it('enforces stage order, terminal states and monotone progress', () => {
  const s = makeReport(scenarioConfig('campus'), 'simulated')
  expect(() => advance(s, { type: 'completed' })).toThrow('stageOrder')
  const a = advance(s, { type: 'progress', value: 14 })
  expect(advance(a, { type: 'progress', value: 7 }).progress).toBe(14)
  const cancelled = advance(s, { type: 'stage_change', stage: 'cancelled' })
  expect(advance(cancelled, { type: 'completed' })).toBe(cancelled)
})
it('parses bounded YAML, JSON and simple local endpoint lists', async () => {
  const paths = { '/items/{id}': { get: {} } }
  expect(await parseSpec(JSON.stringify({ openapi: '3.0', paths }))).toEqual([
    { method: 'GET', path: '/items/1' },
  ])
  expect(await parseSpec('openapi: 3.0.3\npaths:\n  /items:\n    get: {}')).toEqual([
    { method: 'GET', path: '/items' },
  ])
  expect(await parseSpec('GET /items\nPOST /items {"title":"One"}')).toHaveLength(2)
  for (const bad of ['GET //example.org', 'GET /../x', 'POST /x bad', '{}'])
    await expect(parseSpec(bad)).rejects.toThrow()
})
