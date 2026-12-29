import { axes, type Scores, type Sensitivity, type ReportSnapshot } from '../domain'
import { score } from '../society/scores'
import type { ActionableFixPlan } from './types'

export const thresholds = {
  relaxed: { beta: 52, launch: 76 },
  standard: { beta: 65, launch: 85 },
  strict: { beta: 75, launch: 93 },
} as const
const cost = { blocker: 12, high: 6, medium: 3, polish: 1 }
export type Readiness = 'launchReady' | 'betaReady' | 'notReady' | 'insufficient'
export function coverage(s: ReportSnapshot) {
  const ids = new Set(s.explorers.map((step) => step.citizenId))
  const affected = new Set(s.bugs.map((b) => b.citizenId).filter((id) => ids.has(id)))
  const requests = s.peak.requests ?? 0
  const hasTraffic = requests > 0 || s.metrics.some((m) => m.qps > 0)
  const httpSuccess = requests ? 100 * (1 - (s.peak.failed ?? 0) / requests) : undefined
  const success = httpSuccess ?? (ids.size ? 100 * (1 - affected.size / ids.size) : undefined)
  const missingBrowser = s.notices.includes('browserMissing')
  const available = hasTraffic || ids.size > 0
  const limited =
    missingBrowser || s.config.mode === 'static' || (!hasTraffic && s.config.mode !== 'api')
  return {
    available,
    limited,
    hasTraffic,
    passRate: success === undefined ? undefined : Number(success.toFixed(1)),
    http: httpSuccess !== undefined,
  }
}
export function experienceMean(scores: Scores) {
  return score(axes.reduce((n, k) => n + scores[k], 0) / axes.length)
}
export function simulate(
  s: ReportSnapshot,
  plans: ActionableFixPlan[],
  selected: ReadonlySet<string>,
  mode: Sensitivity = s.config.sensitivity,
) {
  const source = s.experience?.overall.scores
  const scores = source
    ? { ...source }
    : { smoothness: 0, convenience: 0, aesthetics: 0, comfort: 0, retention: 0 }
  const { available, limited } = coverage(s)
  let burden = 0,
    blockers = 0,
    high = 0,
    savings = 0,
    applied = 0
  const seen = new Set<string>()
  for (const plan of plans) {
    if (seen.has(plan.id)) continue
    seen.add(plan.id)
    if (!selected.has(plan.id)) {
      burden += cost[plan.severity] * (plan.area === 'engineering' ? 1 : 0.4)
      if (plan.severity === 'blocker') blockers++
      if (plan.severity === 'high') high++
      continue
    }
    applied++
    savings += plan.lift.latencyPct
    for (const key of axes) scores[key] = score(scores[key] + plan.lift[key])
  }
  const savedMs = Math.round(s.peak.p95Ms * Math.min(0.65, savings / 100))
  const p95Ms = Math.max(0, s.peak.p95Ms - savedMs)
  const delay = Math.min(12, Math.max(0, (p95Ms - 650) / 180))
  const reliability = Math.min(12, s.peak.errorRate * 95)
  const engineering = available ? score(100 - burden - delay - reliability) : 0
  const crowd = source ? experienceMean(scores) : 0
  const readiness = score((engineering + crowd) / 2)
  const cutoffs = thresholds[mode]
  let status: Readiness = 'notReady'
  if (!available || !source) status = 'insufficient'
  else if (!blockers) {
    if (readiness >= cutoffs.launch && !limited && (mode !== 'strict' || !high)) status = 'launchReady'
    else if (readiness >= cutoffs.beta) status = 'betaReady'
  }
  return {
    engineering,
    crowd,
    readiness,
    status,
    blockers,
    high,
    cutoffs,
    applied,
    scores,
    p95Ms,
    savedMs,
    retentionLift: scores.retention - (source?.retention ?? 0),
    aestheticsLift: scores.aesthetics - (source?.aesthetics ?? 0),
    smoothnessLift: scores.smoothness - (source?.smoothness ?? 0),
  }
}
export type Projection = ReturnType<typeof simulate>
