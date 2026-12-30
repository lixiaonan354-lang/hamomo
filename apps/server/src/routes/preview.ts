import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { pageKeywords } from '@hamomo/shared'
import { localHost, parseTarget, Rejected, targetGuard } from '../security/targetGuard'
import { ProxyFailure, Transport } from '../security/transport'

const request = z.strictObject({
  url: z.string().trim().min(1).max(2048),
  authorized: z.boolean(),
})

// The user explicitly requests a preview. Never crawl, execute the page or
// forward raw HTML, metadata, query values, credentials or arbitrary headers.
export function registerPreview(app: FastifyInstance) {
  let running: AbortController | undefined
  let next = 0
  app.addHook('preClose', async () => {
    running?.abort()
  })
  app.post('/api/preview', { bodyLimit: 8192 }, async (req, reply) => {
    const input = request.safeParse(req.body)
    if (!input.success) return reply.code(400).send({ error: 'invalidTarget' })
    const url = parseTargetForPreview(input.data.url)
    if (!url) return reply.code(400).send({ error: 'invalidTarget' })
    const remote = !localHost(url)
    if (remote && !input.data.authorized) return reply.code(400).send({ error: 'authorization' })
    if (running || (remote && Date.now() < next)) return reply.code(429).send({ error: 'previewBusy' })
    const controller = new AbortController()
    running = controller
    const abort = () => controller.abort()
    reply.raw.once('close', abort)
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(9000)])
      const target = await targetGuard(url.href, input.data.authorized)
      signal.throwIfAborted()
      const client = new Transport({ target: { ...target, workers: 1, requestBudget: 1 } })
      const result = await client.fetch(target.url, { signal })
      if (
        result.status !== 200 ||
        !/^text\/html(?:;|$)/i.test(result.headers['content-type'] ?? '') ||
        !['identity', ''].includes(result.headers['content-encoding'] ?? '')
      )
        throw Error('preview')
      return pageKeywords(result.body.toString('utf8', 0, 256 * 1024))
    } catch (e) {
      if (e instanceof ProxyFailure) return reply.code(502).send({ error: e.message })
      return reply
        .code(e instanceof Rejected ? 400 : 422)
        .send({ error: e instanceof Rejected ? e.message : 'previewFailed' })
    } finally {
      reply.raw.off('close', abort)
      if (remote) next = Date.now() + 1200
      running = undefined
    }
  })
}

function parseTargetForPreview(value: string) {
  try {
    const url = parseTarget(value)
    url.search = ''
    return url
  } catch {
    return
  }
}
