import type { FastifyInstance } from 'fastify'
export function registerHealth(app: FastifyInstance) {
  app.get('/api/health', async () => ({ status: 'ok', service: 'hamomo', version: 1 }))
}
