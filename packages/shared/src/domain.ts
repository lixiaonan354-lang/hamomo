import { ActionableFixPlanSchema, ModelSuggestionSchema } from './simulator/types'
import { z } from 'zod'

export const locales = ['en-US', 'zh-CN', 'ja-JP'] as const
export type Locale = (typeof locales)[number]
export const roles = [
  'student',
  'developer',
  'manager',
  'designer',
  'operations',
  'parent',
  'freelancer',
  'qa',
  'buyer',
  'access',
  'creator',
  'teacher',
] as const
export const aesthetics = ['minimal', 'vivid', 'dense', 'cozy', 'contrast', 'retro'] as const
export const devices = ['ios', 'android', 'mac', 'windows', 'ipad'] as const
export const networks = ['fiber', '5g', '4g', 'subway', 'delayed'] as const
export const traits = [
  'openness',
  'conscientiousness',
  'extraversion',
  'agreeableness',
  'neuroticism',
] as const
export const categories = [
  'general',
  'saas',
  'shop',
  'education',
  'community',
  'ai',
  'portfolio',
] as const
export const sensitivities = ['relaxed', 'standard', 'strict'] as const
export const stages = [
  'queued',
  'aligning_crowd',
  'exploring_ui',
  'load_testing',
  'simulating_society',
  'generating_fixes',
  'completed',
  'cancelled',
  'failed',
] as const
export const sentiments = ['delighted', 'constructive', 'frustrated', 'alert'] as const
export type Role = (typeof roles)[number]
export type Aesthetic = (typeof aesthetics)[number]
export type Device = (typeof devices)[number]
export type Network = (typeof networks)[number]
export type LocaleText = Record<Locale, string>
export type Stage = (typeof stages)[number]
export type Sensitivity = (typeof sensitivities)[number]
const score = z.number().min(0).max(100)
const grade = z.int().min(1).max(10)
const value = z.number().nonnegative()
const text = z.string().trim().min(1).max(2048)

export const CitizenPersonaSchema = z.object({
  id: text,
  name: text,
  nameIndex: z.int().nonnegative(),
  surnameIndex: z.int().nonnegative(),
  age: z.int().min(18).max(85),
  region: z.int().nonnegative(),
  cityTier: z.int().min(1).max(3),
  role: z.enum(roles),
  story: z.int().nonnegative(),
  outlier: z.boolean(),
  big5: z.record(z.enum(traits), score),
  patienceSeconds: z.int().min(3).max(60),
  techLiteracy: grade,
  bugSensitivity: grade,
  aestheticPreference: z.enum(aesthetics),
  clutterTolerance: grade,
  motionTolerance: grade,
  device: z.enum(devices),
  networkTier: z.enum(networks),
  language: z.enum(locales),
})
export type CitizenPersona = z.infer<typeof CitizenPersonaSchema>
export const PersonalitySchema = z.strictObject({
  big5: z.record(z.enum(traits), z.int().min(0).max(100)),
  patienceSeconds: z.int().min(3).max(60),
  bugSensitivity: grade,
  clutterTolerance: grade,
  motionTolerance: grade,
})
export const PersonalityEditsSchema = z.record(
  z.string().regex(/^HM-(?:0(?!0000)\d{4}|10000)$/),
  PersonalitySchema,
)
export type Personality = z.infer<typeof PersonalitySchema>
export type PersonalityEdits = z.infer<typeof PersonalityEditsSchema>
export const MAX_CITIZENS = 10000
export const MAX_EXPLORERS = 20
export const ProfileSchema = z
  .strictObject({
    category: z.enum(categories),
    adaptive: z.boolean().optional(),
    minAge: z.int().min(18).max(85).default(18),
    maxAge: z.int().min(18).max(85).default(85),
    roles: z.array(z.enum(roles)).max(roles.length).default([]),
    aesthetic: z.enum(aesthetics).optional(),
    devices: z.array(z.enum(devices)).max(devices.length).default([]),
    cohortSize: z.int().min(1).max(MAX_CITIZENS).default(MAX_CITIZENS),
    squadSize: z.int().min(1).max(MAX_EXPLORERS).default(8),
  })
  .refine((p) => p.minAge <= p.maxAge, { path: ['maxAge'], message: 'ageOrder' })
  .transform((p) => ({ ...p, squadSize: Math.min(p.squadSize, p.cohortSize) }))
export type Profile = z.infer<typeof ProfileSchema>
export const GrayTestConfigSchema = z.strictObject({
  mode: z.enum(['url', 'local', 'api', 'static']),
  target: text,
  profile: ProfileSchema,
  personalities: PersonalityEditsSchema.optional(),
  duration: z.enum(['demo', 'rapid', 'standard', 'soak']),
  observe: z.literal(true).optional(),
  sensitivity: z.enum(sensitivities),
  mix: z.enum(['real', 'weak', 'spike']),
  authorized: z.boolean().default(false),
  scenario: z.enum(['campus', 'checkout']).optional(),
  soakHours: z.int().min(1).max(8).default(2),
  readOnly: z.boolean().default(true),
  bandwidthMbps: z.number().min(0.25).max(100).default(10),
  virtualUsers: z.int().min(1).max(10000).default(1000),
})
export type GrayTestConfig = z.infer<typeof GrayTestConfigSchema>
export const BugFindingSchema = z.object({
  id: text,
  kind: z.enum([
    'javascript',
    'http',
    'overflow',
    'image',
    'accessibility',
    'console',
    'latency',
    'friction',
    'contrast',
  ]),
  detail: text,
  url: text,
  steps: z.array(text),
  citizenId: text,
  screenshot: z.string().optional(),
  selector: z.string().optional(),
  status: z.int().optional(),
})
export type BugFinding = z.infer<typeof BugFindingSchema>
export const LoadMetricsSchema = z.object({
  second: z.int().nonnegative(),
  requests: z.int().nonnegative().optional(),
  failed: z.int().nonnegative().optional(),
  activeVUs: z.int().nonnegative(),
  qps: value,
  p50Ms: value,
  p95Ms: value,
  p99Ms: value,
  errorRate: z.number().min(0).max(1),
  throughputKBps: value,
  bandwidthUtilizationPct: score,
  breaking: z.boolean(),
  workers: z.int().nonnegative().optional(),
  phase: z.enum(['warmup', 'steady', 'spike']).optional(),
  modeledP95Ms: value.optional(),
})
export type LoadMetrics = z.infer<typeof LoadMetricsSchema>
export const SocietyPostSchema = z.object({
  id: text,
  citizenId: text,
  sentiment: z.enum(sentiments),
  message: z.record(z.enum(locales), text),
  agrees: z.int().nonnegative(),
  parentId: z.string().optional(),
  bugId: z.string().optional(),
})
export type SocietyPost = z.infer<typeof SocietyPostSchema>
export const ExplorerStepSchema = z.object({
  citizenId: text,
  action: z.enum(['navigate', 'inspect', 'scroll', 'click', 'fill', 'wait', 'audit', 'api']),
  at: value,
  status: z.int().min(0).max(999).optional(),
  detail: text.optional(),
  screenshot: z.string().optional(),
  visualLimit: z.enum(['assetsPending', 'assetsRestricted']).optional(),
  timing: z.object({ ttfb: value, dom: value, lcp: value, bytes: value, load: value }).optional(),
  ux: z
    .object({
      contrast: value,
      unlabelled: value,
      density: value,
      clicks: value,
      changed: z.boolean().optional(),
      overflow: z.boolean().optional(),
      content: z.boolean().optional(),
      loaded: z.boolean().optional(),
      longestTaskMs: value.optional(),
      layoutShift: value.optional(),
      impression: z.string().max(1000).optional(),
    })
    .optional(),
})
export type ExplorerStep = z.infer<typeof ExplorerStepSchema>
export const axes = ['smoothness', 'convenience', 'aesthetics', 'comfort', 'retention'] as const
export const funnelStages = ['landing', 'interaction', 'coreFlow', 'returning'] as const
export type Axis = (typeof axes)[number]
const SegmentSchema = z.object({
  count: z.int().nonnegative(),
  scores: z.record(z.enum(axes), score),
  nps: z.number().min(-100).max(100),
  favorable: score,
  unfavorable: score,
})
export type Segment = z.infer<typeof SegmentSchema>
export type Scores = Segment['scores']
export const ExperienceSchema = z.object({
  overall: SegmentSchema,
  segments: z.record(z.string(), SegmentSchema),
  funnel: z.record(z.enum(funnelStages), z.int().nonnegative()),
  expectedLoadMs: value,
  weakDrop: score,
})
export type Experience = z.infer<typeof ExperienceSchema>
export const ReadSampleSchema = z.strictObject({
  at: z.int().nonnegative(),
  status: z.int().min(0).max(599),
  ms: value.optional(),
})
export type ReadSample = z.infer<typeof ReadSampleSchema>
export const ReportSnapshotSchema = z.object({
  id: text,
  config: GrayTestConfigSchema,
  stage: z.enum(stages),
  createdAt: value,
  bugs: z.array(BugFindingSchema),
  metrics: z.array(LoadMetricsSchema),
  posts: z.array(SocietyPostSchema),
  plans: z.array(ActionableFixPlanSchema).max(96).optional(),
  suggestion: ModelSuggestionSchema.optional(),
  experience: ExperienceSchema.optional(),
  explorers: z.array(ExplorerStepSchema),
  pilotId: z.string().optional(),
  observations: z.array(ReadSampleSchema).max(3).optional(),
  progress: score,
  notices: z.array(z.string()),
  updatedAt: value,
  peak: z.object({
    qps: value,
    p95Ms: value,
    throughputKBps: value,
    errorRate: value,
    ticks: value,
    requests: z.int().nonnegative().optional(),
    failed: z.int().nonnegative().optional(),
    utilization: score.optional(),
    brokenAt: value.optional(),
    modeledP95Ms: value.optional(),
  }),
})
export type ReportSnapshot = z.infer<typeof ReportSnapshotSchema>
