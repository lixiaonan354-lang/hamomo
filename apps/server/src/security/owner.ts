import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'

// Deployments have a single owner. Neither session cookies nor this site's
// credentials belong to a mission, a database row or a browser worker.
const lifetime = 12 * 60 * 60
const cookie = '__Host-hamomo'
const options = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 }
const entry = z.strictObject({ password: z.string().min(1).max(256) })
type Session = { expires: number; timer: NodeJS.Timeout; ends: Set<() => void> }

export function ownerSite(env: NodeJS.ProcessEnv, root: string) {
  const password = env.HAMOMO_OWNER_PASSWORD
  delete env.HAMOMO_OWNER_PASSWORD
  const railway = env.RAILWAY_PUBLIC_DOMAIN
  const host = env.HAMOMO_PUBLIC_ORIGIN || env.RENDER_EXTERNAL_URL || (railway && 'https://' + railway)
  if (
    password === undefined &&
    env.HAMOMO_STANDALONE === undefined &&
    !env.RENDER_EXTERNAL_URL &&
    !env.RAILWAY_ENVIRONMENT_ID &&
    !railway
  )
    return
  if (env.HAMOMO_STANDALONE !== undefined && env.HAMOMO_STANDALONE !== '1')
    throw Error('Expected HAMOMO_STANDALONE=1')
  if (
    !password ||
    password.length < 16 ||
    password.length > 256 ||
    password.trim() !== password ||
    /[\p{Cc}]/u.test(password)
  )
    throw Error('Set HAMOMO_OWNER_PASSWORD to a private password of 16–256 characters')
  // Do not let malformed startup URLs or secrets appear in exception messages.
  const origin = host && URL.parse(host)
  if (
    !origin ||
    origin.protocol !== 'https:' ||
    !origin.hostname.includes('.') ||
    origin.hostname.endsWith('.') ||
    (origin.origin !== host && origin.origin + '/' !== host)
  )
    throw Error('An exact public HTTPS origin is required for the standalone site')
  const salt = randomBytes(24)
  const hash = scryptSync(password, salt, 32, options)
  const temporary =
    env.HAMOMO_TEMPORARY_STORAGE === '1' || (Boolean(railway) && !env.RAILWAY_VOLUME_MOUNT_PATH)
  return { origin, root, salt, hash, temporary }
}
export type OwnerSite = NonNullable<ReturnType<typeof ownerSite>>

function sessionId(req: FastifyRequest) {
  const id = req.headers.cookie?.split(';').find((p) => p.trimStart().startsWith(cookie + '='))
  return id?.trimStart().slice(cookie.length + 1) ?? ''
}
const sessionCookie = (id: string, age: number) =>
  `${cookie}=${id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`

export function registerOwner(app: FastifyInstance, site: OwnerSite) {
  const sessions = new Map<string, Session>()
  const attempts: number[] = []
  let verifying = false
  function revoke(id: string) {
    const session = sessions.get(id)
    if (!session) return
    clearTimeout(session.timer)
    sessions.delete(id)
    for (const end of session.ends) end()
    session.ends.clear()
  }
  function current(req: FastifyRequest) {
    const id = sessionId(req)
    const session = sessions.get(id)
    if (session && session.expires <= Date.now()) return revoke(id)
    return session
  }
  app.addHook('preClose', async () => {
    for (const id of sessions.keys()) revoke(id)
  })
  app.addHook('onRequest', async (req, reply) => {
    const route = req.routeOptions.url
    reply.header('X-Robots-Tag', 'noindex, nofollow').header('Cache-Control', 'no-store')
    // This is the sole unauthenticated readiness probe. There is no loopback
    // or trusted-proxy authentication exception for an API request.
    if (route === '/healthz') return
    const read = req.method === 'GET' || req.method === 'HEAD'
    if (
      req.headers.host !== site.origin.host ||
      (req.headers.origin && req.headers.origin !== site.origin.origin) ||
      (!read && req.headers.origin !== site.origin.origin)
    )
      return reply.code(403).send({ error: 'origin' })
    reply.header('Strict-Transport-Security', 'max-age=31536000')
    // Allow navigation from a bookmark or another site, never cross-site API requests.
    if (
      read &&
      (route === '/' ||
        route === '/index.html' ||
        route === '/mark.svg' ||
        route === '/site.webmanifest' ||
        route === '/app-192.png' ||
        route === '/app-512.png' ||
        route?.startsWith('/entry/'))
    )
      return
    if (req.headers['sec-fetch-site'] === 'cross-site') return reply.code(403).send({ error: 'origin' })
    if (route === '/api/owner/login' && req.method === 'POST') {
      if (req.headers['content-type']?.split(';')[0]?.trim() !== 'application/json')
        return reply.code(415).send({ error: 'invalidRequest' })
      return
    }
    const session = current(req)
    if (!session) return reply.code(401).send({ error: 'signedOut' })
    if (route?.startsWith('/api/'))
      reply.header('X-Hamomo-Session-Ms', Math.max(1, session.expires - Date.now()))
    // Mission streams are hijacked by the SSE route. Revoke the live connection
    // as well as the cookie on logout, expiry, eviction or server shutdown.
    if (route === '/api/missions/:id/stream') {
      const end = () => {
        if (!reply.raw.writableEnded) reply.raw.end()
      }
      session.ends.add(end)
      reply.raw.once('close', () => session.ends.delete(end))
    }
  })
  app.post('/api/owner/login', { bodyLimit: 2048 }, async (req, reply) => {
    const input = entry.safeParse(req.body)
    if (!input.success) return reply.code(400).send({ error: 'invalidRequest' })
    // An installation-wide bound avoids trusting forwarding headers for rate limits.
    const now = Date.now()
    while (attempts.length && attempts[0]! <= now - 60000) attempts.shift()
    if (verifying || attempts.length >= 8) {
      const wait = verifying ? 1 : Math.max(1, Math.ceil((attempts[0]! + 60000 - now) / 1000))
      return reply.header('Retry-After', wait).code(429).send({ error: 'busy' })
    }
    attempts.push(now)
    verifying = true
    try {
      const match = await new Promise<boolean>((resolve, reject) => {
        scrypt(input.data.password, site.salt, site.hash.length, options, (error, hash) =>
          error ? reject(error) : resolve(timingSafeEqual(hash, site.hash)),
        )
      })
      if (!match) return reply.code(401).send({ error: 'signedOut' })
      revoke(sessionId(req))
      const first = sessions.keys().next().value
      if (first && sessions.size >= 8) revoke(first)
      const id = randomBytes(32).toString('base64url')
      sessions.set(id, {
        expires: Date.now() + lifetime * 1000,
        timer: setTimeout(() => revoke(id), lifetime * 1000).unref(),
        ends: new Set(),
      })
      return reply.header('Set-Cookie', sessionCookie(id, lifetime)).code(204).send()
    } finally {
      verifying = false
    }
  })
  app.post('/api/owner/logout', { bodyLimit: 128 }, async (req, reply) => {
    revoke(sessionId(req))
    return reply.header('Set-Cookie', sessionCookie('', 0)).code(204).send()
  })
  return {
    root: site.root,
    temporary: site.temporary,
    signedIn: (req: FastifyRequest) => Boolean(current(req)),
  }
}
