import { openDatabase } from './db/database'
import { registerPersonas } from './routes/personas'
import cors from '@fastify/cors'
import Fastify from 'fastify'
import { registerHealth } from './routes/health'
export function buildApp(filename?: string) {
  const app = Fastify({ logger: false })
  app.register(cors, {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'DELETE'],
  })
  registerHealth(app)
  const db = openDatabase(filename)
  app.addHook('onClose', async () => db.close())
  registerPersonas(app, db)
  return app
}
