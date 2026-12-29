import { expect, it } from 'vitest'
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
