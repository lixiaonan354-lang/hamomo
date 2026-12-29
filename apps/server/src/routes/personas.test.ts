import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, it } from 'vitest'
import type { CitizenPersona } from '@hamomo/shared'
import { buildApp } from '../app'
it('indexes profiles, validates filters and saves only bounded preset definitions across restarts', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'hamomo-test-'))
  const file = join(folder, 'cohorts.sqlite')
  let app = buildApp(file)
  try {
    const first = await app.inject('/api/personas/HM-00001')
    expect(first.json().id).toBe('HM-00001')
    expect((await app.inject('/api/personas/unknown')).statusCode).toBe(404)
    expect((await app.inject('/api/personas/search?limit=999')).statusCode).toBe(400)
    const search = await app.inject(
      '/api/personas/search?occupation=teacher&outlier=true&personality=openness&page=2&limit=3',
    )
    const people = search.json<{ items: CitizenPersona[] }>().items
    expect(people).toHaveLength(3)
    expect(people.every((p) => p.role === 'teacher' && p.outlier && p.big5.openness >= 65)).toBe(true)
    const url = '/api/personas/align'
    expect(
      (await app.inject({ method: 'POST', url, payload: { category: 'ai', cohortSize: 12000 } }))
        .statusCode,
    ).toBe(400)
    const payload = { profile: { category: 'education', cohortSize: 1100 }, saveAs: 'Test cohort' }
    const response = await app.inject({ method: 'POST', url, payload })
    expect(response.json().societyCohort).toHaveLength(1100)
    await app.close()
    app = buildApp(file)
    const summary = await app.inject('/api/personas/summary')
    expect(summary.json()).toMatchObject({
      total: 10000,
      presets: [{ name: 'Test cohort', profile: payload.profile }],
    })
  } finally {
    await app.close()
    rmSync(folder, { recursive: true, force: true })
  }
})
