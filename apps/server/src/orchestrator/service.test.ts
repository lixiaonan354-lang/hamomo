import { expect, it } from 'vitest'
import { scenarioConfig, ReportSnapshotSchema, type ReportSnapshot } from '@hamomo/shared'
import { buildApp } from '../app'
it('streams, persists and replays every phase without persisting secrets', async () => {
  const app = buildApp(undefined, { demoMs: 430 })
  try {
    const origin = await app.listen({ host: '127.0.0.1', port: 0 })
    const url = '/api/missions'
    const config = {
      ...scenarioConfig('campus'),
      target: 'https://campus.example/study?hidden=never-log-this',
    }
    const res = await app.inject({
      method: 'POST',
      url,
      payload: { config, advisor: { provider: 'openai', key: 'never-log-this' } },
    })
    expect(res.statusCode).toBe(202)
    const { id } = res.json<ReportSnapshot>()
    const stream = await fetch(origin + url + '/' + id + '/stream')
    expect(stream.headers.get('content-type')).toContain('text/event-stream')
    const text = await stream.text()
    for (const name of [
      'snapshot',
      'explorer_step',
      'bug_detected',
      'load_tick',
      'experience',
      'society_post',
      'generating_fixes',
      'fix_plans',
      'completed',
    ])
      expect(text).toContain(name)
    expect(text).not.toContain('never-log-this')
    const info = await app.inject(url + '/' + id)
    expect(ReportSnapshotSchema.parse(info.json())).toMatchObject({
      stage: 'completed',
      progress: 100,
      peak: { ticks: 20 },
    })
    expect(info.body).not.toContain('never-log-this')
    expect((await app.inject(url)).json()).toHaveLength(1)
  } finally {
    await app.close()
  }
})
it('allows cancellation and rejects invalid or cross-site jobs before execution', async () => {
  const app = buildApp()
  try {
    const url = '/api/missions'
    const payload = { config: scenarioConfig('checkout') }
    const job = await app.inject({ url, method: 'POST', payload })
    const cancel = await app.inject({ url: url + '/' + job.json().id + '/cancel', method: 'POST' })
    expect(cancel.json().stage).toBe('cancelled')
    expect((await app.inject({ url, method: 'POST', payload: {} })).statusCode).toBe(400)
    expect(
      (
        await app.inject({
          url,
          method: 'POST',
          payload,
          headers: { origin: 'https://attacker.example' },
        })
      ).statusCode,
    ).toBe(403)
  } finally {
    await app.close()
  }
})
it('aborts active work during shutdown and marks unfinished snapshots after a restart', async () => {
  const { openDatabase } = await import('../db/database')
  const { MissionStore } = await import('../db/missions')
  const { MissionService } = await import('./service')
  const { makeReport } = await import('@hamomo/shared')
  const db = openDatabase()
  try {
    const store = new MissionStore(db)
    const config = scenarioConfig('campus')
    store.put(makeReport(config, 'unfinished'))
    const service = new MissionService(db)
    expect(service.get('unfinished')).toMatchObject({ stage: 'failed', notices: ['interrupted'] })
    const live = await service.start({ config })
    await service.close()
    expect(service.get(live.id)?.stage).toBe('cancelled')
  } finally {
    db.close()
  }
})
