import { aesthetics, type BugFinding, type ReportSnapshot, type SocietyPost } from '../domain'
import type { Endpoint } from '../missions/contracts'
import { citizenById } from '../personas/generator'
import { cleanUrl, redact } from '../privacy'
import { findingMessage } from '../society/feed'
import { signals } from '../society/scores'
import { patchFor } from './patches'
import {
  severities,
  priorities,
  type ActionableFixPlan,
  type FixKind,
  type Priority,
  type Severity,
} from './types'

type Area = ActionableFixPlan['area']
type Lift = ActionableFixPlan['lift']
type Rule = [Severity, Priority, Area, Partial<Lift>]
// These are scenario assumptions in points. They are never applied to the observed report.
const rules: Record<FixKind, Rule> = {
  wrap: [
    'high',
    'quickWin',
    'engineering',
    { convenience: 7, aesthetics: 6, retention: 3, comfort: 2 },
  ],
  guard: [
    'blocker',
    'quickWin',
    'engineering',
    { smoothness: 3, convenience: 4, retention: 4, comfort: 5 },
  ],
  script: [
    'blocker',
    'highImpact',
    'engineering',
    { smoothness: 2, convenience: 3, retention: 3, comfort: 4 },
  ],
  server: [
    'blocker',
    'highImpact',
    'engineering',
    { smoothness: 4, retention: 5, convenience: 3, comfort: 6, latencyPct: 5 },
  ],
  route: ['high', 'highImpact', 'engineering', { convenience: 4, retention: 2, comfort: 3 }],
  transport: ['high', 'strategic', 'engineering', { smoothness: 4, retention: 3, comfort: 3 }],
  alt: ['medium', 'quickWin', 'experience', { convenience: 5, retention: 2, comfort: 3 }],
  image: ['medium', 'quickWin', 'engineering', { aesthetics: 6, retention: 2, comfort: 2 }],
  contrast: ['medium', 'quickWin', 'experience', { aesthetics: 8, comfort: 3, retention: 2 }],
  trace: ['medium', 'strategic', 'engineering', { comfort: 1 }],
  delivery: [
    'high',
    'highImpact',
    'engineering',
    { smoothness: 8, retention: 4, comfort: 3, latencyPct: 20 },
  ],
  compress: ['medium', 'quickWin', 'engineering', { smoothness: 4, retention: 2, latencyPct: 8 }],
  shed: [
    'high',
    'strategic',
    'engineering',
    { smoothness: 5, retention: 2, comfort: 4, latencyPct: 12 },
  ],
  steps: ['medium', 'highImpact', 'experience', { convenience: 6, retention: 4, comfort: 2 }],
  tap: ['polish', 'quickWin', 'experience', { convenience: 3, retention: 1, comfort: 1 }],
  skeleton: ['medium', 'highImpact', 'experience', { smoothness: 4, retention: 2, comfort: 3 }],
  hierarchy: ['polish', 'strategic', 'experience', { aesthetics: 5, convenience: 3, retention: 1 }],
  defer: ['medium', 'quickWin', 'engineering', { smoothness: 4, retention: 2 }],
}
function classify(b: BugFinding): FixKind {
  switch (b.kind) {
    case 'javascript':
      return /TypeError.*(?:null|undefined)|reading ['"]/i.test(b.detail) ? 'guard' : 'script'
    case 'console':
      return 'trace'
    case 'http':
      return !b.status ? 'transport' : b.status >= 500 ? 'server' : 'route'
    case 'accessibility':
      return 'alt'
    case 'overflow':
      return 'wrap'
    case 'latency':
      return 'delivery'
    case 'image':
      return 'image'
    case 'friction':
      return 'steps'
    case 'contrast':
      return 'contrast'
  }
}
export function bestStyle(s: ReportSnapshot) {
  return aesthetics
    .filter((key) => s.experience?.segments[key])
    .sort(
      (a, b) =>
        (s.experience?.segments[b]?.favorable ?? 0) - (s.experience?.segments[a]?.favorable ?? 0),
    )[0]
}
export function generatePlans(s: ReportSnapshot, endpoints: Endpoint[] = []): ActionableFixPlan[] {
  const list: ActionableFixPlan[] = []
  function add(kind: FixKind, context: string, b?: BugFinding) {
    if (!b && list.some((plan) => plan.kind === kind)) return
    const [severity, priority, area, delta] = rules[kind]
    const id = b ? 'fix-' + b.id : 'opt-' + kind
    list.push({
      id,
      kind,
      bugId: b?.id,
      area,
      severity,
      priority,
      context: redact(context).slice(0, 512),
      ...patchFor(kind, s, b, endpoints),
      lift: {
        smoothness: 0,
        convenience: 0,
        aesthetics: 0,
        comfort: 0,
        retention: 0,
        latencyPct: 0,
        ...delta,
      },
    })
  }
  for (const b of s.bugs.slice(0, 80))
    add(
      classify(b),
      [b.id, b.status ? 'HTTP ' + b.status : '', b.selector ?? '', cleanUrl(b.url)]
        .filter(Boolean)
        .join(' · '),
      b,
    )
  const g = signals(s)
  const utilization = Math.max(
    s.peak.utilization ?? 0,
    ...s.metrics.map((m) => m.bandwidthUtilizationPct),
  )
  const scores = s.experience?.overall.scores
  const visual = s.config.mode !== 'api' && s.explorers.some((step) => step.ux)
  if (g.latency > 1500) add('delivery', 'P95 · ' + g.latency + ' ms')
  if (utilization >= 80) add('compress', utilization + '% · ' + s.peak.throughputKBps + ' KB/s')
  if (g.error > 0.05 || g.latency > 3000)
    add('shed', s.peak.qps + ' QPS · ' + Number((100 * g.error).toFixed(2)) + '%')
  if (visual) {
    if (g.contrast) add('contrast', 'WCAG AA')
    if (g.labels) add('alt', 'ARIA')
    if (g.pageMs > 1800 && !g.staticOnly) add('defer', 'LCP / load · ' + g.pageMs + ' ms')
    if (g.clicks > 2 || (scores && scores.convenience < 72))
      add('steps', 'UX · ' + (scores?.convenience ?? '—') + '/100')
    if ((s.experience?.weakDrop ?? 0) > 18 && !g.staticOnly)
      add('skeleton', '3G · ' + s.experience!.weakDrop + '%')
    const mobile = s.experience?.segments.ios ?? s.experience?.segments.android
    if (g.overflow || (mobile && mobile.scores.convenience < 72))
      add('tap', 'iOS / Android · ' + (mobile?.scores.convenience ?? '—') + '/100')
    if (g.density > 360 || (scores && scores.aesthetics < 72))
      add('hierarchy', 'UI · ' + (scores?.aesthetics ?? '—') + '/100')
  }
  return list.sort(
    (a, b) =>
      severities.indexOf(a.severity) - severities.indexOf(b.severity) ||
      priorities.indexOf(a.priority) - priorities.indexOf(b.priority) ||
      Number(!!b.bugId) - Number(!!a.bugId),
  )
}

export type Reaction = Pick<SocietyPost, 'citizenId' | 'message'> & { id?: string }
export function linkedQuotes(s: ReportSnapshot, plan: ActionableFixPlan): Reaction[] {
  if (plan.bugId) {
    const posts = s.posts.filter((post) => post.bugId === plan.bugId)
    if (posts.length) return posts.slice(0, 3)
    const bug = s.bugs.find((b) => b.id === plan.bugId)
    const person = bug && citizenById(bug.citizenId)
    return person ? [{ citizenId: person.id, message: findingMessage(bug, person) }] : []
  }
  const match: Partial<Record<FixKind, RegExp>> = {
    skeleton: /commute|connection|draft/i,
    delivery: /\bms\b/,
    defer: /\bms\b/,
    compress: /connection|\bms\b/,
    shed: /failed requests|\bms\b/,
    tap: /thumb|touch/,
    steps: /summary|shortcuts|steps?/,
    hierarchy: /compact|quiet screen/,
    contrast: /daylight|color/i,
    alt: /reader|description|explanation/i,
  }
  const pattern = match[plan.kind]
  return pattern ? s.posts.filter((p) => pattern.test(p.message['en-US'])).slice(0, 2) : []
}
