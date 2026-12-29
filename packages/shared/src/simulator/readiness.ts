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
  const demo = s.config.duration === 'demo'
  const api = s.config.mode === 'api'
  const attempted = new Set(s.explorers.map((step) => step.citizenId))
  const affected = new Set(s.bugs.map((b) => b.citizenId).filter((id) => attempted.has(id)))
  const checks = s.explorers.filter((step) => step.action === (api ? 'api' : 'audit'))
  // Older snapshots did not record the main document's HTTP status. Only
  // completed audits (or an API response with a success code) count there.
  const successful = checks.filter((step) => {
    if (step.ux?.content === false || step.ux?.loaded === false) return false
    if (step.status !== undefined) return step.status >= 200 && step.status < 300
    if (api) return /→ 2\d\d$/.test(step.detail ?? '')
    return (
      !!step.timing &&
      !s.bugs.some(
        (b) =>
          b.kind === 'http' &&
          b.citizenId === step.citizenId &&
          b.status &&
          b.status >= 400 &&
          b.url === s.config.target,
      )
    )
  })
  const ids = demo ? attempted : new Set(successful.map((step) => step.citizenId))
  const requests = s.peak.requests ?? 0
  const hasTraffic = requests > 0 || s.metrics.some((m) => m.qps > 0)
  const httpSuccess =
    requests && s.peak.failed !== undefined && s.peak.failed <= requests
      ? 100 * (1 - s.peak.failed / requests)
      : undefined
  const available = demo ? hasTraffic || ids.size > 0 : successful.length > 0
  const clean = [...ids].filter((id) => !affected.has(id)).length
  const success = httpSuccess ?? (demo && attempted.size ? (100 * clean) / attempted.size : undefined)
  const attempts = api ? checks.length : attempted.size
  const completed = api ? successful.length : ids.size
  const loads = successful.flatMap((step) => (step.timing ? [step.timing.load] : []))
  loads.sort((a, b) => a - b)
  const middle = Math.floor(loads.length / 2)
  const medianLoad =
    loads.length < 3
      ? undefined
      : loads.length % 2
        ? loads[middle]
        : (loads[middle]! + loads[middle - 1]!) / 2
  const clicked = new Set(s.explorers.filter((e) => e.action === 'click').map((e) => e.citizenId))
  const changes = successful.filter(
    (e) => e.ux?.changed && e.ux.clicks > 0 && clicked.has(e.citizenId),
  ).length
  const hasMeasurements = successful.every(
    ({ ux, timing, status }) =>
      status !== undefined &&
      timing &&
      timing.load > 0 &&
      timing.lcp > 0 &&
      ux?.loaded === true &&
      ux?.content &&
      ux.changed !== undefined &&
      ux.layoutShift !== undefined &&
      ux.longestTaskMs !== undefined &&
      ux.overflow !== undefined,
  )
  const complete = available && completed === attempts && !s.notices.includes('browserMissing')
  // A read-only homepage, an API, a static file and an empty load run cannot
  // establish release readiness. Do not impute a perfect mark for a missing axis.
  const scorable = demo
    ? available
    : complete &&
      hasMeasurements &&
      !api &&
      s.stage === 'completed' &&
      !s.config.readOnly &&
      s.config.mode !== 'static' &&
      successful.length === completed &&
      checks.length === completed &&
      completed === s.config.profile.squadSize &&
      changes > 0 &&
      requests > 0 &&
      s.peak.ticks > 0 &&
      s.peak.failed !== undefined &&
      s.peak.failed < requests
  const limited = !complete || !scorable || !hasTraffic
  const passed = (check: (step: (typeof checks)[number]) => boolean) => successful.filter(check).length
  const uxChecks =
    scorable && !demo
      ? {
          timely: passed((e) => Math.max(e.timing!.load, e.timing!.lcp) <= 2500),
          stable: passed((e) => e.ux!.layoutShift! <= 0.1),
          responsive: passed((e) => e.ux!.longestTaskMs! <= 200),
          clear: passed((e) => !e.ux!.overflow && !e.ux!.contrast && !e.ux!.unlabelled),
          changed: changes,
        }
      : undefined
  const shifts = successful.flatMap((e) => e.ux?.layoutShift ?? [])
  const tasks = successful.flatMap((e) => e.ux?.longestTaskMs ?? [])
  return {
    available,
    scorable,
    changes,
    uxChecks,
    maxLayoutShift: shifts.length ? Math.max(...shifts) : undefined,
    longestTaskMs: tasks.length ? Math.max(...tasks) : undefined,
    limited,
    hasTraffic,
    attempts,
    planned: !demo && !api ? s.config.profile.squadSize : undefined,
    completed,
    steps: s.explorers.length,
    clicks: s.explorers.filter((e) => e.action === 'click').length,
    medianLoad,
    minLoad: loads[0],
    maxLoad: loads.at(-1),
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
  const { available, limited, scorable, uxChecks, completed } = coverage(s)
  const source = available ? s.experience?.overall.scores : undefined
  const scores = source
    ? { ...source }
    : { smoothness: 0, convenience: 0, aesthetics: 0, comfort: 0, retention: 0 }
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
      // Suggestions based on taste and free-form AI drafts are not findings.
      if (plan.bugId || s.config.duration === 'demo') {
        burden += cost[plan.severity] * (plan.area === 'engineering' ? 1 : 0.4)
        if (plan.severity === 'blocker') blockers++
        if (plan.severity === 'high') high++
      }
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
  const engineering = scorable ? score(100 - burden - delay - reliability) : 0
  // Actual runs use five equally weighted browser checks across the complete
  // squad. Persona forecasts stay separate, even when an advisor is enabled.
  const crowd = uxChecks
    ? score((Object.values(uxChecks).reduce((sum, n) => sum + n, 0) * 20) / completed)
    : scorable && source
      ? experienceMean(scores)
      : 0
  const ready = scorable && Boolean(uxChecks || source)
  const readiness = ready ? score((engineering + crowd) / 2) : 0
  const cutoffs = thresholds[mode]
  let status: Readiness = 'notReady'
  if (!ready) status = 'insufficient'
  else if (
    !blockers &&
    (s.config.duration === 'demo' || (s.peak.errorRate <= 0.05 && s.peak.p95Ms <= 3000))
  ) {
    if (readiness >= cutoffs.launch && !limited && (mode !== 'strict' || !high)) status = 'launchReady'
    else if (readiness >= cutoffs.beta) status = 'betaReady'
  }
  return {
    engineering,
    deductions: { findings: burden, delay, errors: reliability },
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
