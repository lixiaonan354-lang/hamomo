import { z } from 'zod'

export const severities = ['blocker', 'high', 'medium', 'polish'] as const
export const priorities = ['quickWin', 'highImpact', 'strategic'] as const
export const fixKinds = [
  'wrap',
  'guard',
  'script',
  'server',
  'route',
  'transport',
  'alt',
  'image',
  'contrast',
  'trace',
  'delivery',
  'compress',
  'shed',
  'steps',
  'tap',
  'skeleton',
  'hierarchy',
  'defer',
] as const
export type FixKind = (typeof fixKinds)[number]
export type Severity = (typeof severities)[number]
export type Priority = (typeof priorities)[number]

const delta = z.number().min(0).max(100)
const id = z.string().regex(/^[a-zA-Z0-9-]{1,72}$/)
export const ActionableFixPlanSchema = z.object({
  id,
  bugId: id.optional(),
  kind: z.enum(fixKinds),
  severity: z.enum(severities),
  priority: z.enum(priorities),
  area: z.enum(['engineering', 'experience']),
  context: z.string().max(512),
  language: z.enum(['css', 'html', 'javascript', 'typescript', 'nginx']),
  code: z.string().min(1).max(6000),
  lift: z.object({
    smoothness: delta,
    convenience: delta,
    aesthetics: delta,
    comfort: delta,
    retention: delta,
    latencyPct: delta,
  }),
})
export type ActionableFixPlan = z.infer<typeof ActionableFixPlanSchema>
export const ModelSuggestionSchema = z.object({ planId: id, code: z.string().min(1).max(1800) })
export type ModelSuggestion = z.infer<typeof ModelSuggestionSchema>
