import { createServer } from 'node:http'
import { once } from 'node:events'
import { expect, it } from 'vitest'
import { buildApp } from '../app'

it('returns only recognized signals from one loopback GET and drops query, cookies, markup and redirects', async () => {
  const seen: string[] = []
  const server = createServer((req, res) => {
    seen.push(
      [req.method, req.url, req.headers.cookie ?? '', req.headers.authorization ?? ''].join(' '),
    )
    if (req.url === '/redirect') {
      res.writeHead(302, { location: '/second' })
      res.end()
      return
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(
      '<!doctype html><title>Campus 学校 · PRIVATE_TITLE</title><p>学生</p><script>fetch("/second");/* checkout */</script><input value="PRIVATE_TOKEN">',
    )
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error()
  const url = 'http://127.0.0.1:' + address.port
  const app = buildApp()
  const preview = (path: string) =>
    app.inject({
      url: '/api/preview',
      method: 'POST',
      headers: { cookie: 'private=abc', authorization: 'test' },
      payload: { url: url + path, authorized: false },
    })
  try {
    const response = await preview('/home?q=PRIVATE#cart')
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      primary: expect.arrayContaining(['campus', '学校']),
      body: ['学生'],
    })
    expect(response.body).not.toMatch(/PRIVATE|checkout|cart|script/)
    expect((await preview('/redirect')).statusCode).toBe(422)
    expect(seen).toEqual(['GET /home  ', 'GET /redirect  '])
    expect((await app.inject('/api/missions')).json()).toEqual([])
  } finally {
    await app.close()
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
})

it('requires explicit ownership for a public preview and applies target rules before any connection', async () => {
  const app = buildApp()
  const preview = (url: string, authorized = false) =>
    app.inject({ url: '/api/preview', method: 'POST', payload: { url, authorized } })
  try {
    expect((await preview('https://example.test/')).json()).toEqual({ error: 'authorization' })
    expect((await preview('http://name:pass@127.0.0.1:4100/')).json()).toEqual({
      error: 'invalidTarget',
    })
    expect((await preview('http://127.0.0.1:6379/', true)).json()).toEqual({ error: 'blockedTarget' })
    expect((await preview('https://example.test:9000/', true)).json()).toEqual({
      error: 'blockedTarget',
    })
    expect((await preview('https://example.test/', true)).statusCode).toBe(429)
    expect(
      (
        await app.inject({
          url: '/api/preview',
          method: 'POST',
          headers: { origin: 'https://other.test' },
          payload: { url: 'https://example.test', authorized: true },
        })
      ).statusCode,
    ).toBe(403)
  } finally {
    await app.close()
  }
})
