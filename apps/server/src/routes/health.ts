import type { FastifyInstance } from 'fastify'
export function registerHealth(app: FastifyInstance) {
  app.get('/healthz', async (_req, reply) =>
    reply.header('Cache-Control', 'no-store').type('text/plain').send('OK'),
  )
  app.get('/api/health', async () => ({ status: 'ok', service: 'hamomo', version: 1 }))
}
