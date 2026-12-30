import { z } from 'zod'
import type { DatabaseSync } from 'node:sqlite'
import type { FastifyInstance } from 'fastify'
import {
  align,
  portrait,
  citizenById,
  citizensFor,
  contextualize,
  interpretPersonality,
  DescriptionSchema,
  PersonalitySchema,
  roles,
  devices,
  aesthetics,
  networks,
  traits,
  ProfileSchema,
} from '@hamomo/shared'
import { presets, saveCohort } from '../db/database'
import { readEdits, writeEdit } from '../db/personalities'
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
  const general = { category: 'general' } as const
  type Request = { Params: { id: string } }
  app.get('/api/personas/personalities', async () => readEdits(db))
  app.post<Request>('/api/personas/:id/analyze', { bodyLimit: 4096 }, async (req, reply) => {
    const original = citizenById(req.params.id)
    if (!original) return reply.code(404).send({ error: 'unknownCitizen' })
    const parsed = DescriptionSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: 'invalidRequest' })
    return interpretPersonality(
      parsed.data.base ?? readEdits(db)[original.id] ?? original,
      parsed.data.text,
    )
  })
  app.post<Request>('/api/personas/:id/personality', { bodyLimit: 2048 }, async (req, reply) => {
    if (!citizenById(req.params.id)) return reply.code(404).send({ error: 'unknownCitizen' })
    const parsed = PersonalitySchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: 'invalidRequest' })
    writeEdit(db, req.params.id, parsed.data)
    return parsed.data
  })
  app.delete<Request>('/api/personas/:id/personality', async (req, reply) => {
    if (!citizenById(req.params.id)) return reply.code(404).send({ error: 'unknownCitizen' })
    writeEdit(db, req.params.id)
    return reply.code(204).send()
  })
  app.get('/api/personas/summary', async () => ({
    ...portrait(citizensFor(general, readEdits(db))),
    presets: presets(db),
  }))
  app.get('/api/personas/search', async (req, reply) => {
    const params = search.safeParse(req.query)
    if (!params.success) return reply.code(400).send({ error: 'invalidFilter' })
    const f = params.data
    const list = citizensFor(general, readEdits(db)).filter(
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
    const person = citizenById(req.params.id)
    return person
      ? contextualize(person, general, readEdits(db))
      : reply.code(404).send({ error: 'unknownCitizen' })
  })
  app.post('/api/personas/align', { bodyLimit: 8192 }, async (req, reply) => {
    const parsed = alignment.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: 'invalidProfile' })
    const profile = 'profile' in parsed.data ? parsed.data.profile : parsed.data
    if ('saveAs' in parsed.data && parsed.data.saveAs) saveCohort(db, parsed.data.saveAs, profile)
    const { societyCohort, ...result } = align(profile, citizensFor(profile, readEdits(db)))
    return { ...result, societyCohort: societyCohort.map((p) => p.id) }
  })
}
