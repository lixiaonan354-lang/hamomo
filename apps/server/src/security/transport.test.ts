import { once } from 'node:events'
import http from 'node:http'
import type { Socket } from 'node:net'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { targetGuard } from './targetGuard'
import { ProxyFailure, Transport } from './transport'

// A loopback stand-in for the operator's proxy. It never forwards a request.
let proxy: http.Server
const sockets = new Set<Socket>()
let base: string
beforeEach(async () => {
  proxy = http.createServer((_request, response) => response.end('direct'))
  proxy.on('connection', (socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
  })
  proxy.listen(0, '127.0.0.1')
  await once(proxy, 'listening')
  const addr = proxy.address()
  if (!addr || typeof addr === 'string') throw Error('missing fixture port')
  base = 'http://127.0.0.1:' + addr.port
  vi.stubEnv('HAMOMO_USE_ENV_PROXY', '1')
  for (const name of ['http_proxy', 'HTTP_PROXY', 'https_proxy', 'HTTPS_PROXY']) vi.stubEnv(name, base)
  for (const name of ['no_proxy', 'NO_PROXY']) vi.stubEnv(name, '')
})
afterEach(async () => {
  vi.unstubAllEnvs()
  for (const socket of sockets) socket.destroy()
  await new Promise<void>((done) => proxy.close(() => done()))
})

function clientFor(url = 'https://app.example/') {
  return new Transport({
    target: {
      url: new URL(url),
      address: '192.0.2.41',
      local: false,
      workers: 1,
      requestsPerSecond: 1,
      requestBudget: 45,
    },
  })
}

it('leaves direct and loopback traffic alone and respects operator exclusions', async () => {
  const tunnels = vi.fn()
  proxy.on('connect', tunnels)
  const local = await targetGuard(base, false)
  const synthetic = { ...local, local: false, url: new URL(base.replace('127.0.0.1', 'app.example')) }
  const read = async (client: Transport) => {
    const r = await client.fetch(client.url, { signal: AbortSignal.timeout(2000) })
    expect(r.body.toString()).toBe('direct')
  }
  await read(new Transport({ target: local }))
  vi.stubEnv('HAMOMO_USE_ENV_PROXY', undefined)
  await read(new Transport({ target: synthetic }))
  vi.stubEnv('HAMOMO_USE_ENV_PROXY', '1')
  vi.stubEnv('no_proxy', 'app.example')
  await read(new Transport({ target: synthetic }))
  expect(tunnels).not.toHaveBeenCalled()
})

it('pins HTTP, retains Host and refuses cross-origin requests, writes and private headers', async () => {
  const client = clientFor('http://app.example/details?q=two')
  const transport = new Transport(client.validated, { Authorization: 'local-only' })
  const seen: string[] = []
  proxy.on('connect', (req, socket) => {
    seen.push(req.method + ' ' + req.url)
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
    socket.once('data', (data: Buffer) => {
      seen.push(data.toString())
      socket.end('HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok')
    })
  })
  const signal = AbortSignal.timeout(2000)
  await expect(transport.fetch(new URL('http://other.example/'), { signal })).rejects.toThrow(
    'blockedTarget',
  )
  await expect(transport.fetch(transport.url, { signal, method: 'POST' })).rejects.toThrow(
    'blockedTarget',
  )
  const response = await transport.fetch(transport.url, { signal })
  expect(response.body.toString()).toBe('ok')
  expect(seen).toHaveLength(2)
  expect(seen[0]).toBe('CONNECT 192.0.2.41:80')
  expect(seen[1]).toMatch(/^GET \/details\?q=two HTTP\/1.1\r\n/i)
  expect(seen[1]).toMatch(/\r\nHost: app\.example\r\n/i)
  expect(seen[1]).not.toContain('local-only')
  expect(transport.remaining).toBe(44)
  expect(transport.busy).toBe(0)
})

it('uses only the vetted HTTPS address and never treats a gateway rejection as website evidence', async () => {
  const client = clientFor()
  let destination: string | undefined
  proxy.on('connect', (req, socket) => {
    destination = req.url
    socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n')
  })
  await expect(client.fetch(client.url, { signal: AbortSignal.timeout(2000) })).rejects.toThrow(
    ProxyFailure,
  )
  expect(destination).toBe('192.0.2.41:443')
  expect(client.remaining).toBe(44)
  expect(client.busy).toBe(0)
})

it.each(['cancellation', 'timeout'])('closes a stalled tunnel on %s', async (reason) => {
  const client = clientFor()
  const controller = new AbortController()
  const deadline = new AbortController()
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(deadline.signal)
  const closed = new Promise<void>((resolve) => {
    proxy.on('connect', (_req, socket) => {
      socket.on('end', () => socket.end())
      socket.once('close', () => resolve())
      socket.resume()
      if (reason === 'cancellation') controller.abort()
      else deadline.abort(new DOMException('timed out', 'TimeoutError'))
    })
  })
  const result = client.fetch(client.url, { signal: controller.signal })
  if (reason === 'cancellation') await expect(result).rejects.toMatchObject({ name: 'AbortError' })
  else await expect(result).rejects.toThrow(ProxyFailure)
  expect(timeout).toHaveBeenCalledWith(8000)
  await closed
  expect(client.busy).toBe(0)
})

it('rejects invalid operator settings without exposing them or trying a direct connection', async () => {
  vi.stubEnv('https_proxy', 'unsupported://untrusted.invalid/')
  const client = clientFor()
  await expect(client.fetch(client.url, { signal: AbortSignal.timeout(1000) })).rejects.toThrow(
    /^proxyFailed$/,
  )
  expect(client.busy).toBe(0)
})
