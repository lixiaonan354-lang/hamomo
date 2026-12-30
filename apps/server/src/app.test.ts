import { expect, it, vi } from 'vitest'
import { buildApp } from './app'
it('reports health, allowing only the local web origin for cross-origin reads', async () => {
  const app = buildApp()
  try {
    const result = await app.inject({
      url: '/api/health',
      headers: { origin: 'http://localhost:5173' },
    })
    expect(result.statusCode).toBe(200)
    expect(result.json()).toEqual({ status: 'ok', service: 'hamomo', version: 1 })
    expect(result.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    const foreign = await app.inject({ url: '/api/health', headers: { origin: 'https://example.com' } })
    expect(foreign.headers['access-control-allow-origin']).toBeUndefined()
  } finally {
    await app.close()
  }
})

it('accepts the configured mobile gateway host and rejects other hosts or foreign submissions', async () => {
  const host = 'phone.example'
  const origin = 'https://' + host
  vi.stubEnv('HAMOMO_PUBLIC_ORIGIN', origin)
  const app = buildApp()
  try {
    const health = await app.inject({ url: '/api/health', headers: { host, origin } })
    expect(health.statusCode).toBe(200)
    expect(health.headers['access-control-allow-origin']).toBe(origin)
    const submit = (headers: Record<string, string>) =>
      app.inject({
        url: '/api/preview',
        method: 'POST',
        headers: { host, origin, ...headers },
        payload: { url: 'https://app.example', authorized: false },
      })
    expect((await submit({})).json()).toEqual({ error: 'authorization' })
    const invalid: Record<string, string>[] = [
      { host: 'other.example' },
      { origin: 'https://other.example' },
      { 'sec-fetch-site': 'cross-site' },
    ]
    for (const headers of invalid) expect((await submit(headers)).statusCode).toBe(403)
  } finally {
    vi.unstubAllEnvs()
    await app.close()
  }
})
