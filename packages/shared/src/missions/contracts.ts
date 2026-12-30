import { z } from 'zod'
import {
  GrayTestConfigSchema,
  type GrayTestConfig,
  type ReportSnapshot,
  type ReadSample,
  type BugFinding,
  type LoadMetrics,
  type SocietyPost,
  type ExplorerStep,
  type Stage,
} from '../domain'

export const providers = ['zero', 'openai', 'gemini', 'anthropic', 'ollama'] as const
export const durations = ['demo', 'rapid', 'standard', 'soak'] as const
export const mixes = ['real', 'weak', 'spike'] as const
export const modes = ['url', 'local', 'api', 'static'] as const
export const scenarios = ['campus', 'checkout'] as const
export type Scenario = (typeof scenarios)[number]
export function scenarioConfig(scenario: Scenario, cohortSize = 10000): GrayTestConfig {
  return GrayTestConfigSchema.parse({
    duration: 'demo',
    scenario,
    mode: 'url',
    target: scenario === 'campus' ? 'https://campus.example/study' : 'https://indie.example/checkout',
    sensitivity: 'standard',
    mix: scenario === 'campus' ? 'real' : 'weak',
    profile: {
      category: scenario === 'campus' ? 'education' : 'shop',
      cohortSize,
      squadSize: 8,
    },
  })
}
export const AdvisorSchema = z.strictObject({
  provider: z.enum(providers).default('zero'),
  key: z.string().max(512).optional(),
  endpoint: z.string().max(200).optional(),
  model: z
    .string()
    .max(80)
    .regex(/^[a-zA-Z0-9.\-_:]+$/)
    .optional(),
})
export type Advisor = z.infer<typeof AdvisorSchema>
export const fileSchema = z.strictObject({
  name: z.string().min(1).max(160),
  base64: z.string().min(4).max(11200000),
})
export type Upload = z.infer<typeof fileSchema>
export const endpointSchema = z.strictObject({
  method: z.enum(['GET', 'HEAD', 'POST']),
  path: z
    .string()
    .min(1)
    .max(1024)
    .regex(/^\/(?!\/)/),
  sample: z.string().max(8192).optional(),
  required: z.array(z.string().max(100)).max(30).optional(),
})
export type Endpoint = z.infer<typeof endpointSchema>
export const SubmissionSchema = z.strictObject({
  config: GrayTestConfigSchema,
  headers: z
    .record(
      z.string().regex(/^(authorization|x-api-key|accept-language|x-test-[a-z0-9-]{1,50})$/i),
      z
        .string()
        .max(2048)
        .regex(/^[\x20-\x7e]*$/),
    )
    .refine((headers) => {
      const names = Object.keys(headers)
      return (
        names.length <= 16 &&
        new Set(names.map((name) => name.toLowerCase())).size === names.length &&
        Object.entries(headers).reduce(
          (bytes, [name, value]) => bytes + name.length + value.length + 4,
          0,
        ) <= 16384
      )
    })
    .optional(),
  focus: z.string().max(320).optional(),
  source: z.string().max(500).optional(),
  spec: z.string().max(256000).optional(),
  files: z.array(fileSchema).min(1).max(6).optional(),
  advisor: AdvisorSchema.optional(),
})
export type Submission = z.infer<typeof SubmissionSchema>
export type MissionEvent =
  | { type: 'audience_refined'; profile: GrayTestConfig['profile']; pilotId: string }
  | { type: 'stage_change'; stage: Stage }
  | { type: 'explorer_step'; step: ExplorerStep }
  | { type: 'bug_detected'; bug: BugFinding }
  | { type: 'load_tick'; metrics: LoadMetrics }
  | { type: 'observation'; sample: ReadSample }
  | { type: 'experience'; experience: NonNullable<ReportSnapshot['experience']> }
  | { type: 'society_post'; post: SocietyPost }
  | { type: 'progress'; value: number }
  | { type: 'notice'; code: string }
  | {
      type: 'fix_plans'
      plans: NonNullable<ReportSnapshot['plans']>
      suggestion?: ReportSnapshot['suggestion']
    }
  | { type: 'completed' }
export type StreamEvent = MissionEvent | { type: 'snapshot'; snapshot: ReportSnapshot }
export type Emit = (event: MissionEvent) => void
export function isTerminal(stage: Stage) {
  return stage === 'completed' || stage === 'failed' || stage === 'cancelled'
}
export function totalSeconds(config: GrayTestConfig) {
  return { demo: 15, rapid: 120, standard: 900, soak: config.soakHours * 3600 }[config.duration]
}
export function makeReport(config: GrayTestConfig, id: string, now = Date.now()): ReportSnapshot {
  return {
    id,
    config,
    createdAt: now,
    updatedAt: now,
    progress: 0,
    stage: 'queued',
    explorers: [],
    metrics: [],
    posts: [],
    bugs: [],
    notices: [],
    peak: { qps: 0, p95Ms: 0, throughputKBps: 0, errorRate: 0, ticks: 0 },
  }
}
const next: Partial<Record<Stage, Stage>> = {
  queued: 'aligning_crowd',
  aligning_crowd: 'exploring_ui',
  exploring_ui: 'load_testing',
  load_testing: 'simulating_society',
  simulating_society: 'generating_fixes',
  generating_fixes: 'completed',
}
function transition(s: ReportSnapshot, stage: Stage) {
  if (stage !== 'cancelled' && stage !== 'failed' && next[s.stage] !== stage) throw Error('stageOrder')
  return { ...s, stage }
}
// Copy-on-write for both React and SQLite. Long runs retain peaks and a rolling 3-minute chart.
export function advance(report: ReportSnapshot, e: MissionEvent): ReportSnapshot {
  if (isTerminal(report.stage)) return report
  const s = { ...report, updatedAt: Date.now() }
  switch (e.type) {
    case 'audience_refined':
      return { ...s, pilotId: e.pilotId, config: { ...s.config, profile: e.profile } }
    case 'stage_change':
      return transition(s, e.stage)
    case 'progress':
      return { ...s, progress: Math.max(s.progress, Math.min(99, e.value)) }
    case 'explorer_step':
      return { ...s, explorers: [...s.explorers, e.step].slice(-180) }
    case 'observation':
      return { ...s, observations: [...(s.observations ?? []), e.sample].slice(0, 3) }
    case 'bug_detected':
      return s.bugs.length >= 80 || s.bugs.some((b) => b.id === e.bug.id)
        ? s
        : { ...s, bugs: [...s.bugs, e.bug] }
    case 'experience':
      return { ...s, experience: e.experience }
    case 'society_post':
      return { ...s, posts: [...s.posts, e.post].slice(-60) }
    case 'load_tick': {
      const m = e.metrics
      return {
        ...s,
        metrics: [...s.metrics, m].slice(-180),
        peak: {
          ticks: s.peak.ticks + 1,
          requests: (s.peak.requests ?? 0) + (m.requests ?? 0),
          failed: (s.peak.failed ?? 0) + (m.failed ?? 0),
          utilization: Math.max(s.peak.utilization ?? 0, m.bandwidthUtilizationPct),
          modeledP95Ms: Math.max(m.modeledP95Ms ?? 0, s.peak.modeledP95Ms ?? 0),
          qps: Math.max(m.qps, s.peak.qps),
          p95Ms: Math.max(m.p95Ms, s.peak.p95Ms),
          throughputKBps: Math.max(m.throughputKBps, s.peak.throughputKBps),
          errorRate: Math.max(m.errorRate, s.peak.errorRate),
          brokenAt: s.peak.brokenAt ?? (m.breaking ? m.activeVUs : undefined),
        },
      }
    }
    case 'notice':
      return s.notices.includes(e.code) ? s : { ...s, notices: [...s.notices, e.code] }
    case 'fix_plans':
      return { ...s, plans: e.plans, suggestion: e.suggestion }
    case 'completed':
      return { ...transition(s, 'completed'), progress: 100 }
  }
}
export function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, ms)
    function cancel() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', cancel, { once: true })
  })
}
