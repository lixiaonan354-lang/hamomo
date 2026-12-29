import { z } from 'zod'
import type { DatabaseSync } from 'node:sqlite'
import type { FastifyInstance } from 'fastify'
import {
  align,
  portrait,
  getCitizens,
  roles,
  devices,
  aesthetics,
  networks,
  traits,
  ProfileSchema,
} from '@hamomo/shared'
import { presets, saveCohort } from '../db/database'
const search = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  occupation: z.enum(roles).optional(),
  aesthetic: z.enum(aesthetics).optional(),
  network: z.enum(networks).optional(),
  device: z.enum(devices).optional(),
  personality: z.enum(traits).optional(),
  outlier: z.enum(['true', 'false']).optional(),
  q: z.string().trim().max(60).optional(),
})
const alignment = z.union([
  ProfileSchema,
  z.strictObject({ profile: ProfileSchema, saveAs: z.string().trim().min(1).max(60).optional() }),
])
export function registerPersonas(app: FastifyInstance, db: DatabaseSync) {
  const pool = getCitizens(),
    index = new Map(pool.map((p) => [p.id, p])),
    summary = portrait(pool)
  app.get('/api/personas/summary', async () => ({ ...summary, presets: presets(db) }))
  app.get('/api/personas/search', async (req, reply) => {
    const params = search.safeParse(req.query)
    if (!params.success) return reply.code(400).send({ error: 'invalidFilter' })
    const f = params.data
    const list = pool.filter(
      (p) =>
        (!f.occupation || f.occupation === p.role) &&
        (!f.device || f.device === p.device) &&
        (!f.aesthetic || f.aesthetic === p.aestheticPreference) &&
        (!f.network || f.network === p.networkTier) &&
        (!f.outlier || p.outlier === (f.outlier === 'true')) &&
        (!f.personality || p.big5[f.personality] >= 65) &&
        (!f.q || (p.name + ' ' + p.id).toLowerCase().includes(f.q.toLowerCase())),
    )
    const offset = (f.page - 1) * f.limit
    return { total: list.length, page: f.page, items: list.slice(offset, offset + f.limit) }
  })
  app.get<{ Params: { id: string } }>('/api/personas/:id', async (req, reply) => {
    const person = index.get(req.params.id)
    return person ?? reply.code(404).send({ error: 'unknownCitizen' })
  })
  app.post('/api/personas/align', { bodyLimit: 8192 }, async (req, reply) => {
    const parsed = alignment.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: 'invalidProfile' })
    const profile = 'profile' in parsed.data ? parsed.data.profile : parsed.data
    if ('saveAs' in parsed.data && parsed.data.saveAs) saveCohort(db, parsed.data.saveAs, profile)
    const { societyCohort, ...result } = align(profile, pool)
    return { ...result, societyCohort: societyCohort.map((p) => p.id) }
  })
}
