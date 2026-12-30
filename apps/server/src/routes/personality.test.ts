import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, it } from 'vitest'
import {
  citizenById,
  interpretPersonality,
  personalityOf,
  reportCitizen,
  ReportSnapshotSchema,
  scenarioConfig,
  type CitizenPersona,
} from '@hamomo/shared'
import { buildApp } from '../app'
it('previews descriptions without storing text, persists explicit edits, and freezes a mission snapshot', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hamomo-personality-'))
  const path = join(dir, 'db.sqlite')
  let app = buildApp(path, { demoMs: 50 })
  const id = 'HM-00006',
    route = '/api/personas/' + id
  const text = 'Very friendly, meticulous, waits 9 seconds. ExampleNote'
  const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload })
  try {
    const p = citizenById(id)!
    const analyzed = await post(route + '/analyze', { text })
    expect(analyzed.statusCode).toBe(200)
    expect(analyzed.json()).toEqual(interpretPersonality(p, text))
    expect(analyzed.body).not.toContain('ExampleNote')
    expect((await app.inject('/api/personas/personalities')).json()).toEqual({})
    const { values } = analyzed.json()
    const saved = await post(route + '/personality', values)
    expect(saved.statusCode).toBe(200)
    expect(personalityOf((await app.inject(route)).json<CitizenPersona>())).toEqual(values)
    expect((await app.inject('/api/personas/search?q=' + id)).json().items[0].patienceSeconds).toBe(9)
    await app.close()
    app = buildApp(path, { demoMs: 100 })
    const stored = await app.inject('/api/personas/personalities')
    expect(stored.json()).toEqual({ [id]: values })
    expect(stored.headers['cache-control']).toBe('no-store')
    const config = scenarioConfig('campus')
    config.profile.adaptive = true
    const created = await post('/api/missions', { config })
    expect(created.statusCode).toBe(202)
    const mission = '/api/missions/' + created.json().id
    const reset = await app.inject({ method: 'DELETE', url: route + '/personality' })
    expect(reset.statusCode).toBe(204)
    expect((await app.inject(route)).json().patienceSeconds).toBe(p.patienceSeconds)
    await app.inject(mission + '/stream')
    const history = await app.inject(mission)
    const report = ReportSnapshotSchema.parse(history.json())
    expect(report.stage).toBe('completed')
    expect(history.body).not.toContain('ExampleNote')
    expect(personalityOf(reportCitizen(id, report.config)!)).toEqual(values)
    expect((await app.inject('/api/personas/personalities')).json()).toEqual({})
    expect(
      (await post('/api/missions', { config: { ...config, personalities: { [id]: values } } }))
        .statusCode,
    ).toBe(400)
  } finally {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  }
})
it('checks IDs, origin, content type and numeric bounds for edits', async () => {
  const app = buildApp()
  const url = '/api/personas/HM-10000/personality'
  const values = personalityOf(citizenById('HM-10000')!)
  try {
    for (const body of [
      { ...values, patienceSeconds: 0 },
      { ...values, text: 'must not persist' },
      { ...values, big5: { ...values.big5, openness: 1000 } },
    ]) {
      const r = await app.inject({ url, method: 'POST', payload: body })
      expect(r.statusCode).toBe(400)
    }
    expect(
      (await app.inject({ url: url.replace('10000', '10001'), method: 'POST', payload: values }))
        .statusCode,
    ).toBe(404)
    expect(
      (
        await app.inject({
          url,
          method: 'POST',
          headers: { origin: 'https://other.invalid' },
          payload: values,
        })
      ).statusCode,
    ).toBe(403)
    expect(
      (
        await app.inject({
          url,
          method: 'POST',
          headers: { 'content-type': 'text/plain' },
          payload: 'no',
        })
      ).statusCode,
    ).toBe(415)
    for (const text of ['   ', 'a'.repeat(501)]) {
      expect(
        (
          await app.inject({
            url: url.replace('personality', 'analyze'),
            method: 'POST',
            payload: { text },
          })
        ).statusCode,
      ).toBe(400)
    }
    expect((await app.inject('/api/personas/personalities')).json()).toEqual({})
  } finally {
    await app.close()
  }
})
