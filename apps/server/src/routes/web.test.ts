import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { buildApp } from '../app'
import { scenarioConfig } from '@hamomo/shared'

it('serves just the compiled frontend, negotiates gzip and pins the startup script in the CSP', async () => {
  const root = mkdtempSync(join(tmpdir(), 'hamomo-static-'))
  const script = 'document.body.dataset.theme="dark"'
  mkdirSync(join(root, 'assets'))
  writeFileSync(join(root, 'index.html'), '<html><head><script>' + script + '</script></head></html>')
  writeFileSync(join(root, 'mark.svg'), '<svg/>')
  writeFileSync(join(root, 'assets', 'app-qwe123.js'), 'export default 1')
  writeFileSync(join(root, 'assets', 'input.txt'), 'not public')
  writeFileSync(join(root, '.hidden'), 'not public')
  const app = buildApp(undefined, { webRoot: root })
  try {
    const page = await app.inject('/')
    expect(page.body).toContain('name="hamomo-api"')
    expect(page.headers['content-security-policy']).toContain(
      "'sha256-" + createHash('sha256').update(script).digest('base64') + "'",
    )
    expect(page.headers['x-frame-options']).toBe('DENY')
    expect(page.headers['cache-control']).toBe('no-cache')
    expect((await app.inject('/mark.svg')).headers['content-type']).toContain('image/svg+xml')
    for (const path of [
      '/.hidden',
      '/assets/input.txt',
      '/assets/no-file.js',
      '/api/not-an-endpoint',
    ]) {
      const response = await app.inject(path)
      expect(response.statusCode).toBe(404)
      expect(response.body).not.toContain('not public')
    }
    for (const encoding of ['gzip, deflate, br', 'br, gzip;q=0.5']) {
      const asset = await app.inject({
        url: '/assets/app-qwe123.js',
        headers: { 'accept-encoding': encoding },
      })
      expect(asset.headers['content-encoding']).toBe('gzip')
      expect(asset.headers['cache-control']).toContain('immutable')
      expect(gunzipSync(asset.rawPayload).toString()).toBe('export default 1')
    }
    expect(
      (await app.inject({ url: '/', headers: { 'accept-encoding': 'gzip;q=0' } })).headers[
        'content-encoding'
      ],
    ).toBeUndefined()
    expect(
      (await app.inject({ url: '/api/health', headers: { origin: 'http://localhost:5173' } }))
        .statusCode,
    ).toBe(403)
  } finally {
    await app.close()
    rmSync(root, { recursive: true, force: true })
  }
})
it('refuses foreign API hosts, untrusted origins and cross-site submissions without reflecting request bodies', async () => {
  const app = buildApp()
  try {
    for (const headers of [
      { host: 'remote.invalid' },
      { origin: 'https://other.example' },
      { 'sec-fetch-site': 'cross-site' },
    ]) {
      const result = await app.inject({
        url: '/api/missions',
        method: 'POST',
        payload: { config: scenarioConfig('campus') },
        headers,
      })
      expect(result.statusCode).toBe(403)
      expect(result.headers['cache-control']).toBe('no-store')
    }
    const broken = await app.inject({
      method: 'POST',
      url: '/api/missions',
      headers: { 'content-type': 'application/json' },
      payload: '{"hidden":"omit-echo",invalid}',
    })
    expect(broken.statusCode).toBe(400)
    expect(broken.json()).toEqual({ error: 'invalidRequest' })
    expect(broken.body).not.toContain('omit-echo')
    expect((await app.inject('/unknown?key=omit-echo')).body).not.toContain('omit-echo')
    expect((await app.inject('/api/missions')).json()).toEqual([])
  } finally {
    await app.close()
  }
})
it('limits concurrent runs and closes a connected event stream on shutdown', async () => {
  const app = buildApp()
  const origin = await app.listen({ host: '127.0.0.1', port: 0 })
  let closed = false
  try {
    const launch = () =>
      app.inject({
        method: 'POST',
        url: '/api/missions',
        payload: { config: scenarioConfig('checkout') },
      })
    const jobs = await Promise.all([launch(), launch(), launch(), launch()])
    expect(jobs.map((job) => job.statusCode).sort()).toEqual([202, 202, 202, 429])
    const id = jobs.find((job) => job.statusCode === 202)!.json().id
    const res = await fetch(origin + '/api/missions/' + id + '/stream', {
      signal: AbortSignal.timeout(8000),
    })
    expect(res.status).toBe(200)
    const log = res.text()
    await app.close()
    closed = true
    expect(await log).toContain('"stage":"cancelled"')
  } finally {
    if (!closed) await app.close()
  }
}, 12000)
