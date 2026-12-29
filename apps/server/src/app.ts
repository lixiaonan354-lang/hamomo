import cors from '@fastify/cors'
import Fastify from 'fastify'
import { registerHealth } from './routes/health'
export function buildApp() {
  const app = Fastify({ logger: false })
  app.register(cors, {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'DELETE'],
  })
  registerHealth(app)
  return app
}
