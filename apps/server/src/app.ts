import { registerPreview } from './routes/preview'
import { registerWeb } from './routes/web'
import { realRunner } from './engines/runner'
import { registerMissions } from './routes/missions'
import { MissionService, type Runner } from './orchestrator/service'
import { openDatabase } from './db/database'
import { registerPersonas } from './routes/personas'
import cors from '@fastify/cors'
import Fastify from 'fastify'
import { registerHealth } from './routes/health'
import { registerOwner, type OwnerSite } from './security/owner'
export function buildApp(
  filename?: string,
  options: { runner?: Runner; demoMs?: number; webRoot?: string; owner?: OwnerSite } = {},
) {
  const app = Fastify({
    logger: false,
    requestTimeout: 30000,
    connectionTimeout: 0,
    keepAliveTimeout: 8000,
  })
  const external =
    options.owner?.origin ??
    (process.env.HAMOMO_PUBLIC_ORIGIN ? new URL(process.env.HAMOMO_PUBLIC_ORIGIN) : undefined)
  const webOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173']
  const allowed = options.webRoot ? [] : webOrigins
  if (external) allowed.push(external.origin)
  // Fastify's default malformed-JSON and 404 responses may quote request content.
  app.setErrorHandler((error, _req, reply) => {
    const status =
      error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number'
        ? error.statusCode
        : 500
    reply
      .code(status >= 400 && status <= 599 ? status : 500)
      .send({ error: status >= 500 ? 'missionError' : 'invalidRequest' })
  })
  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'notFound' }))
  app.addHook('onRequest', async (_req, reply) => {
    reply
      .header('X-Content-Type-Options', 'nosniff')
      .header('Referrer-Policy', 'no-referrer')
      .header('X-Frame-Options', 'DENY')
  })
  const owner = options.owner && registerOwner(app, options.owner)
  if (!owner)
    app.register(cors, {
      origin: allowed,
      methods: ['GET', 'POST', 'DELETE'],
    })
  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/api/')) return
    reply.header('Cache-Control', 'no-store')
    const host = req.headers.host ?? ''
    if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host) && host !== external?.host)
      return reply.code(403).send({ error: 'origin' })
    const origin = req.headers.origin
    if (
      origin &&
      !allowed.includes(origin) &&
      origin !== 'http://' + req.headers.host &&
      origin !== 'https://' + req.headers.host
    )
      return reply.code(403).send({ error: 'origin' })
    if (req.headers['sec-fetch-site'] === 'cross-site') return reply.code(403).send({ error: 'origin' })
    if (
      req.method === 'POST' &&
      (req.url.split('?')[0] === '/api/missions' ||
        req.url.split('?')[0] === '/api/preview' ||
        req.url.startsWith('/api/personas/')) &&
      !req.headers['content-type']?.startsWith('application/json')
    )
      return reply.code(415).send({ error: 'invalidRequest' })
  })
  if (options.webRoot) registerWeb(app, options.webRoot, owner)
  registerHealth(app)
  registerPreview(app)
  const db = openDatabase(filename)
  app.addHook('onClose', async () => db.close())
  registerPersonas(app, db)
  registerMissions(app, new MissionService(db, options.runner ?? realRunner(), options.demoMs))
  return app
}
