import { randomBytes } from 'node:crypto'
import { request } from 'node:http'
import { once } from 'node:events'
import { scenarioConfig } from '@hamomo/shared'
import { afterEach, expect, it, vi } from 'vitest'
import { buildApp } from '../app'
import { browserWorkers } from '../engines/playwrightExplorer'
import { ownerSite } from './owner'

const host = 'desk.example'
it('serializes local profiles on small servers and never increases public concurrency', () => {
  expect(browserWorkers(true, false)).toBe(3)
  expect(browserWorkers(true, true)).toBe(1)
  expect(browserWorkers(false, false)).toBe(1)
  expect(browserWorkers(false, true)).toBe(1)
})
const origin = 'https://' + host
const password = randomBytes(26).toString('hex')
const credentials = { HAMOMO_OWNER_PASSWORD: password }
const owner = ownerSite({ ...credentials, HAMOMO_PUBLIC_ORIGIN: origin }, 'owner')!
const active = new Set<ReturnType<typeof buildApp>>()
function fixture() {
  const app = buildApp(undefined, { owner })
  active.add(app)
  const login = (value: string, cookie = '') =>
    app.inject({
      method: 'POST',
      url: '/api/owner/login',
      headers: { host, origin, cookie },
      payload: { password: value },
    })
  return { app, login }
}
afterEach(async () => {
  vi.restoreAllMocks()
  for (const app of active) await app.close()
  active.clear()
})
it('uses one exact HTTPS origin, keeps local mode and fails closed on incomplete hosting settings', () => {
  expect(ownerSite({}, '')).toBeUndefined()
  expect(ownerSite({ HAMOMO_PUBLIC_ORIGIN: origin }, '')).toBeUndefined()
  expect(ownerSite({ ...credentials, RENDER_EXTERNAL_URL: origin }, '')?.origin.host).toBe(host)
  expect(ownerSite({ ...credentials, RAILWAY_PUBLIC_DOMAIN: host }, '')?.origin.host).toBe(host)
  const env: NodeJS.ProcessEnv = {
    ...credentials,
    HAMOMO_PUBLIC_ORIGIN: origin + '/',
    RENDER_EXTERNAL_URL: 'https://other.example',
  }
  expect(ownerSite(env, '')?.origin.host).toBe(host)
  expect(env.HAMOMO_OWNER_PASSWORD).toBeUndefined()
  for (const missing of [
    { HAMOMO_STANDALONE: '1' },
    { RAILWAY_ENVIRONMENT_ID: 'local' },
    { RENDER_EXTERNAL_URL: origin },
    { HAMOMO_OWNER_PASSWORD: 'short' },
  ])
    expect(() => ownerSite({ ...missing }, '')).toThrow(/HAMOMO_OWNER_PASSWORD/)
  for (const invalid of [
    '',
    'http://desk.example',
    'https://user@desk.example',
    origin + '/other',
    origin + '?q',
    origin + '#page',
  ])
    expect(() => ownerSite({ ...credentials, HAMOMO_PUBLIC_ORIGIN: invalid }, '')).toThrow(
      /HTTPS origin/,
    )
})
it('protects every data route, including streams, screenshots and preview before submission', async () => {
  const { app } = fixture()
  expect((await app.inject('/healthz')).body).toBe('OK')
  for (const path of [
    '/api/health',
    '/api/missions',
    '/api/missions/abc',
    '/api/missions/abc/stream',
    '/api/missions/abc/artifacts/example',
    '/api/personas/summary',
    '/api/personas/personalities',
  ]) {
    const response = await app.inject({ url: path, headers: { host } })
    expect(response.statusCode, path).toBe(401)
    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.body).not.toContain(password)
  }
  for (const url of [
    '/api/missions',
    '/api/preview',
    '/api/missions/abc/cancel',
    '/api/personas/HM-00006/analyze',
    '/api/personas/HM-00006/personality',
  ]) {
    const result = await app.inject({ url, method: 'POST', headers: { host, origin }, payload: {} })
    expect(result.statusCode, url).toBe(401)
  }
  expect(
    (
      await app.inject({
        url: '/api/personas/HM-00006/personality',
        method: 'DELETE',
        headers: { host, origin },
      })
    ).statusCode,
  ).toBe(401)
})
it('accepts only same-origin JSON sign-in without reflecting passwords or allowing another host', async () => {
  const { app, login } = fixture()
  const url = '/api/owner/login'
  for (const headers of [
    { host },
    { host, origin: 'https://other.example' },
    { host: 'localhost', origin },
    { host, origin, 'sec-fetch-site': 'cross-site' },
  ]) {
    const result = await app.inject({ method: 'POST', url, headers, payload: { password } })
    expect(result.statusCode).toBe(403)
    expect(result.headers['set-cookie']).toBeUndefined()
  }
  const text = await app.inject({
    method: 'POST',
    url,
    headers: { host, origin, 'content-type': 'text/plain' },
    payload: password,
  })
  expect(text.statusCode).toBe(415)
  expect(text.body).not.toContain(password)
  const extra = await app.inject({
    method: 'POST',
    url,
    headers: { host, origin },
    payload: { password, unexpected: true },
  })
  expect(extra.statusCode).toBe(400)
  const wrong = await login(password.slice(1))
  expect(wrong.statusCode).toBe(401)
  expect(wrong.body).not.toContain(password.slice(1))
  expect(wrong.headers['set-cookie']).toBeUndefined()
})
it('issues an opaque cookie and revokes the prior session on rotation, sign-out or expiration', async () => {
  const { app, login } = fixture()
  const result = await login(password)
  expect(result.statusCode).toBe(204)
  const value = String(result.headers['set-cookie'])
  expect(value).toMatch(
    /^__Host-hamomo=[\w-]{43}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200$/,
  )
  expect(value).not.toContain(password)
  const cookie = value.split(';')[0]!
  const read = (cookie: string) => app.inject({ url: '/api/missions', headers: { host, cookie } })
  expect((await read('theme=light; ' + cookie)).json()).toEqual([])
  const next = String((await login(password, cookie)).headers['set-cookie']).split(';')[0]!
  expect(next).not.toEqual(cookie)
  expect((await read(cookie)).statusCode).toBe(401)
  const loggedOut = await app.inject({
    method: 'POST',
    url: '/api/owner/logout',
    headers: { host, origin, cookie: next },
  })
  expect(loggedOut.statusCode).toBe(204)
  expect(loggedOut.headers['set-cookie']).toContain('Max-Age=0')
  expect((await read(next)).statusCode).toBe(401)
  const again = String((await login(password)).headers['set-cookie']).split(';')[0]!
  expect((await read(again)).statusCode).toBe(200)
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 43200001)
  expect((await read(again)).statusCode).toBe(401)
})
it('admits only one password verification at a time and releases the cooldown after one minute', async () => {
  const { login } = fixture()
  const pair = await Promise.all([login(password), login(password)])
  expect(pair.map((r) => r.statusCode).sort()).toEqual([204, 429])
  for (let i = 1; i < 8; i++) expect((await login(password)).statusCode).toBe(204)
  const limited = await login(password)
  expect(limited.statusCode).toBe(429)
  expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0)
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61000)
  expect((await login(password)).statusCode).toBe(204)
}, 20000)

it('disconnects an already-open stream when that session signs out', async () => {
  const { app, login } = fixture()
  const base = await app.listen({ host: '127.0.0.1', port: 0 })
  const cookie = String((await login(password)).headers['set-cookie']).split(';')[0]!
  const headers = { host, origin, cookie }
  const mission = await app.inject({
    method: 'POST',
    url: '/api/missions',
    headers,
    payload: { config: scenarioConfig('campus') },
  })
  expect(mission.statusCode).toBe(202)
  const id = mission.json().id
  const connection = request(base + '/api/missions/' + id + '/stream', {
    headers,
    signal: AbortSignal.timeout(5000),
  })
  const response = once(connection, 'response')
  connection.end()
  const [stream] = await response
  expect(stream.statusCode).toBe(200)
  const ended = once(stream, 'end')
  stream.resume()
  const result = await app.inject({ method: 'POST', url: '/api/owner/logout', headers })
  expect(result.statusCode).toBe(204)
  await ended
  expect(stream.complete).toBe(true)
}, 10000)
