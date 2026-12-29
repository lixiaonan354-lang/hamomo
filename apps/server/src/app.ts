import { realRunner } from './engines/runner'
import { registerMissions } from './routes/missions'
import { MissionService, type Runner } from './orchestrator/service'
import { openDatabase } from './db/database'
import { registerPersonas } from './routes/personas'
import cors from '@fastify/cors'
import Fastify from 'fastify'
import { registerHealth } from './routes/health'
export function buildApp(filename?: string, options: { runner?: Runner; demoMs?: number } = {}) {
  const app = Fastify({ logger: false })
  app.register(cors, {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'DELETE'],
  })
  app.addHook('onRequest', async (req, reply) => {
    const origin = req.headers.origin
    if (
      origin &&
      origin !== 'http://127.0.0.1:5173' &&
      origin !== 'http://localhost:5173' &&
      origin !== 'http://' + req.headers.host &&
      origin !== 'https://' + req.headers.host
    )
      return reply.code(403).send({ error: 'origin' })
    if (req.headers['sec-fetch-site'] === 'cross-site') return reply.code(403).send({ error: 'origin' })
    if (
      req.method === 'POST' &&
      req.url === '/api/missions' &&
      !req.headers['content-type']?.startsWith('application/json')
    )
      return reply.code(415).send({ error: 'invalidRequest' })
    if (req.url.startsWith('/api/')) reply.header('Cache-Control', 'no-store')
  })
  registerHealth(app)
  const db = openDatabase(filename)
  app.addHook('onClose', async () => db.close())
  registerPersonas(app, db)
  registerMissions(app, new MissionService(db, options.runner ?? realRunner(), options.demoMs))
  return app
}
