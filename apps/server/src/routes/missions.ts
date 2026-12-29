import type { FastifyInstance } from 'fastify'
import { isTerminal, SubmissionSchema, type StreamEvent } from '@hamomo/shared'
import type { MissionService } from '../orchestrator/service'
import { Rejected } from '../security/targetGuard'
type Path = { Params: { id: string } }
export function registerMissions(app: FastifyInstance, service: MissionService) {
  let liveStreams = 0
  app.addHook('preClose', async () => {
    await service.close()
  })
  app.get<{ Params: { id: string; token: string } }>(
    '/api/missions/:id/artifacts/:token',
    async (req, reply) => {
      const bytes = service.artifact(req.params.id, req.params.token)
      if (!bytes) return reply.code(404).send({ error: 'missingMission' })
      return reply
        .type('image/jpeg')
        .header('X-Content-Type-Options', 'nosniff')
        .header('Cross-Origin-Resource-Policy', 'same-origin')
        .send(bytes)
    },
  )
  app.get('/api/missions', async () => service.list())
  app.post('/api/missions', { bodyLimit: 12 * 1024 * 1024 }, async (req, reply) => {
    const parsed = SubmissionSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: 'invalidRequest' })
    try {
      const report = await service.start(parsed.data)
      return reply.code(202).send(report)
    } catch (err) {
      const error = err instanceof Rejected ? err.message : 'invalidRequest'
      return reply.code(error === 'busy' ? 429 : 400).send({ error })
    }
  })
  app.get<Path>(
    '/api/missions/:id',
    async (req, reply) =>
      service.get(req.params.id) ?? reply.code(404).send({ error: 'missingMission' }),
  )
  app.post<Path>(
    '/api/missions/:id/cancel',
    async (req, reply) =>
      (await service.cancel(req.params.id)) ?? reply.code(404).send({ error: 'missingMission' }),
  )
  app.get<Path>('/api/missions/:id/stream', async (req, reply) => {
    const { id } = req.params
    const snapshot = service.get(id)
    if (!snapshot) return reply.code(404).send({ error: 'missingMission' })
    if (liveStreams >= 32) return reply.code(429).send({ error: 'busy' })
    reply.hijack()
    const stream = reply.raw
    for (const [key, value] of Object.entries(reply.getHeaders()))
      if (value !== undefined) stream.setHeader(key, value)
    stream.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
      Connection: 'keep-alive',
    })
    const send = (e: StreamEvent) => {
      if (stream.destroyed || stream.writableEnded) return
      if (stream.writableLength > 1024 * 1024) {
        stream.end()
        return
      }
      stream.write('data: ' + JSON.stringify(e) + '\n\n')
      if (e.type === 'completed' || (e.type === 'stage_change' && isTerminal(e.stage))) stream.end()
    }
    send({ type: 'snapshot', snapshot })
    if (isTerminal(snapshot.stage)) {
      stream.end()
      return
    }
    liveStreams++
    const off = service.subscribe(id, send)
    const keepAlive = setInterval(() => {
      if (!stream.destroyed) stream.write(': keep-alive\n\n')
    }, 12000)
    stream.once('close', () => {
      liveStreams--
      clearInterval(keepAlive)
      off()
    })
  })
}
