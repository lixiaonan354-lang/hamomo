import {
  axes,
  type ReportSnapshot,
  type CitizenPersona,
  type Scores,
  type Experience,
  type Segment,
} from '../domain'

export function score(n: number) {
  return Math.round(Math.max(0, Math.min(100, n)))
}
const mean = (items: number[]) => items.reduce((a, b) => a + b, 0) / Math.max(1, items.length)
export function signals(s: ReportSnapshot) {
  const stats = s.explorers.flatMap((item) => (item.timing ? [item.timing] : []))
  const ux = s.explorers.flatMap((item) => (item.ux ? [item.ux] : []))
  const pageMs = Math.round(mean(stats.map((t) => Math.max(t.lcp, t.load))))
  const latency = Math.max(s.peak.p95Ms, ...s.metrics.map((m) => m.p95Ms))
  const error = Math.max(s.peak.errorRate, ...s.metrics.map((m) => m.errorRate))
  const slowMs = Math.max(pageMs, latency)
  const severe = s.bugs.filter((b) => b.kind === 'javascript' || b.kind === 'http').length
  return {
    pageMs,
    latency,
    error,
    slowMs,
    severe,
    density: Math.round(mean(ux.map((x) => x.density))),
    clicks: mean(ux.map((x) => x.clicks)),
    broken: Math.min(1, s.bugs.filter((b) => b.kind === 'image').length),
    overflow: s.bugs.some((b) => b.kind === 'overflow'),
    contrast: ux.some((x) => x.contrast > 0) || s.bugs.some((b) => b.kind === 'contrast'),
    labels: ux.some((x) => x.unlabelled > 0) || s.bugs.some((b) => b.kind === 'accessibility'),
    apparent: Math.max(slowMs, s.peak.modeledP95Ms ?? 0, ...s.metrics.map((m) => m.modeledP95Ms ?? 0)),
    hasTiming: stats.length > 0 || s.metrics.length > 0,
    staticOnly: s.config.mode === 'static',
    context: s.config.profile.aesthetic,
  }
}
export type Signals = ReturnType<typeof signals>

export function scorePerson(p: CitizenPersona, g: Signals): Scores {
  const weak = p.networkTier === 'subway' || p.networkTier === 'delayed'
  const mobile = ['ios', 'android'].includes(p.device)
  const delay = weak ? Math.max(g.apparent, g.slowMs * 1.25) : g.slowMs
  const impatient = delay / Math.max(1, p.patienceSeconds * 1000)
  const pressure = Math.min(66, delay / 141 + impatient * 23)
  const defects = Math.min(28, g.severe * 3.2 + g.broken * 2) * (0.53 + p.bugSensitivity / 12)
  const errors = Math.min(61, g.error * 130)
  const labels = g.labels ? (p.role === 'access' ? 24 : 6) : 0
  const layout = g.overflow ? (mobile ? 17 : 5) : 0
  const clutter = Math.min(15, Math.max(0, (g.density - 70 - p.clutterTolerance * 35) * 0.054))
  const overload = Math.max(0, g.clicks - 2) * Math.max(0.5, 4.4 - p.techLiteracy * 0.31)
  const openness = (p.big5.openness - 50) * 0.11
  const smoothness = score(97 - pressure - errors - defects * 0.42 + (p.patienceSeconds - 20) * 0.15)
  const convenience = score(
    94 -
      layout -
      labels -
      overload -
      clutter * 0.52 -
      defects * 0.75 -
      errors * 0.32 +
      (p.techLiteracy - 5) * 1.1,
  )
  const aesthetics = score(
    89 +
      openness +
      (p.aestheticPreference === g.context ? 7 : 0) -
      layout * 0.7 -
      clutter -
      g.broken * 10 -
      (g.contrast ? (p.aestheticPreference === 'contrast' ? 26 : 8) : 0),
  )
  const comfort = score(
    95 -
      p.big5.neuroticism * 0.11 -
      errors * 0.68 -
      pressure * 0.42 -
      defects -
      0.5 * layout -
      labels * 0.5 +
      (p.big5.agreeableness - 50) * 0.09,
  )
  const retention = score(
    0.35 * smoothness +
      0.24 * convenience +
      0.16 * aesthetics +
      0.25 * comfort -
      errors * 0.32 -
      defects * 0.56 +
      (p.big5.extraversion - 50) * 0.12,
  )
  return { smoothness, convenience, aesthetics, comfort, retention }
}
export function experience(s: ReportSnapshot, pool: CitizenPersona[]): Experience {
  const g = signals(s)
  const groups: Record<string, Segment> = {}
  let first = 0,
    core = 0,
    returning = 0,
    weak = 0,
    dropped = 0
  for (const p of pool) {
    const scores = scorePerson(p, g)
    const { smoothness, convenience, retention } = scores
    const satisfaction =
      retention + (p.big5.agreeableness - 50) * 0.24 + (p.big5.extraversion - 50) * 0.14
    const nps = satisfaction >= 82 ? 1 : satisfaction < 63 ? -1 : 0
    const interact = 0.32 + (0.68 * smoothness) / 100
    const finish = interact * (0.2 + (0.8 * convenience) / 100)
    first += interact
    core += finish
    returning += (finish * retention) / 100
    if (p.networkTier === 'subway' || p.networkTier === 'delayed') {
      weak++
      dropped += 1 - interact
    }
    for (const key of ['all', p.role, p.networkTier, p.aestheticPreference, p.device]) {
      const group = (groups[key] ??= {
        count: 0,
        nps: 0,
        favorable: 0,
        unfavorable: 0,
        scores: { smoothness: 0, convenience: 0, retention: 0, aesthetics: 0, comfort: 0 },
      })
      group.count++
      group.nps += nps
      group.favorable += Number(scores.aesthetics >= 78)
      group.unfavorable += Number(scores.aesthetics < 66)
      for (const axis of axes) group.scores[axis] += scores[axis]
    }
  }
  for (const group of Object.values(groups)) {
    for (const axis of axes) group.scores[axis] = score(group.scores[axis] / group.count)
    group.nps = Math.round((group.nps * 100) / group.count)
    group.favorable = score((group.favorable * 100) / group.count)
    group.unfavorable = Math.min(100 - group.favorable, score((group.unfavorable * 100) / group.count))
  }
  const { all, ...segments } = groups
  if (!all) throw Error('emptyCohort')
  return {
    overall: all,
    segments,
    funnel: {
      landing: pool.length,
      interaction: Math.round(first),
      coreFlow: Math.round(core),
      returning: Math.round(returning),
    },
    expectedLoadMs: g.slowMs,
    weakDrop: score((100 * dropped) / Math.max(1, weak)),
  }
}
