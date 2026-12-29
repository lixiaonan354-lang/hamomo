import {
  align,
  axes,
  bestStyle,
  cleanUrl,
  coverage,
  describe,
  displayName,
  citizenById,
  funnelStages,
  linkedQuotes,
  redact,
  simulate,
  type ActionableFixPlan,
  type Locale,
  type PersonaWord,
  type ReportSnapshot,
  type Sensitivity,
  type Reaction,
} from '@hamomo/shared'
import { copyFor, planText } from './language'

export type ExportOptions = {
  s: ReportSnapshot
  plans: ActionableFixPlan[]
  selected: ReadonlySet<string>
  mode: Sensitivity
  locale: Locale
}
function selectedQuote(p: Reaction, locale: Locale) {
  const person = citizenById(p.citizenId)
  return { author: person ? displayName(person, locale) : '—', text: redact(p.message[locale]) }
}
function portrait(s: ReportSnapshot, locale: Locale) {
  const data = align(s.config.profile).breakdown
  const t = copyFor(locale)
  const sections = {
    age: 'age',
    roles: 'role',
    devices: 'device',
    networks: 'network',
    aesthetics: 'style',
    patience: 'patientRange',
  } as const
  const keys = Object.keys(sections) as (keyof typeof sections)[]
  return keys.map((id) => ({
    id,
    label: t(sections[id]),
    groups: Object.entries(data[id])
      .sort(([a, m], [b, n]) =>
        id === 'age' || id === 'patience' ? parseInt(a, 10) - parseInt(b, 10) : n - m,
      )
      .map(([name, count]) => ({
        name: id === 'age' || id === 'patience' ? name : describe(name as PersonaWord, locale),
        count,
      })),
  }))
}

// Whitelist measurements field by field. Raw settings, request bodies, images and model replies stay out.
export function createReport({ s, plans, selected, mode, locale }: ExportOptions) {
  const t = copyFor(locale)
  const baseline = simulate(s, plans, new Set(), mode)
  const projection = simulate(s, plans, selected, mode)
  const fmt = (value: ReturnType<typeof simulate>) => ({ ...value, label: t(value.status) })
  const name = s.config.scenario
    ? t(s.config.scenario)
    : s.config.mode === 'static'
      ? t('static')
      : cleanUrl(s.config.target)
  const { peak, experience } = s
  const style = bestStyle(s)
  const info = coverage(s)
  const findings = s.bugs.map((b) => ({
    id: redact(b.id),
    kind: b.kind,
    label: t(b.kind),
    url: cleanUrl(b.url),
    status: b.status,
    detail: redact(b.detail),
    selector: b.selector ? redact(b.selector) : undefined,
    steps: b.steps.map((item) => redact(item)),
    citizenId: redact(b.citizenId),
  }))
  const fixes = plans.map((p) => ({
    id: redact(p.id),
    bugId: p.bugId ? redact(p.bugId) : undefined,
    kind: p.kind,
    ...planText(p.kind, locale),
    severity: p.severity,
    severityLabel: t(p.severity),
    priority: p.priority,
    priorityLabel: t(p.priority),
    area: p.area,
    context: redact(p.context),
    language: p.language,
    code: redact(p.code),
    selected: selected.has(p.id),
    quotes: linkedQuotes(s, p).map((q) => selectedQuote(q, locale)),
  }))
  const all = s.posts.filter((p) => !p.parentId)
  const top = [...all].sort((a, b) => b.agrees - a.agrees).slice(0, 5)
  return {
    schemaVersion: 1,
    language: locale,
    mission: {
      name,
      started: new Date(s.createdAt).toISOString(),
      type: t(s.config.duration === 'demo' ? 'simulated' : 'measured'),
      sensitivity: mode,
    },
    verdict: { baseline: fmt(baseline), projection: fmt(projection), coverage: info },
    audience: {
      count: s.config.profile.cohortSize,
      breakdown: portrait(s, locale),
      scores: experience?.overall.scores,
      nps: experience?.overall.nps,
      funnel: experience?.funnel,
      weakDrop: experience?.weakDrop,
      topStyle: style ? describe(style, locale) : undefined,
      favorable: style ? experience?.segments[style]?.favorable : undefined,
    },
    load: {
      ticks: peak.ticks,
      requests: peak.requests,
      failed: peak.failed,
      qps: peak.qps,
      p95Ms: peak.p95Ms,
      errorRate: peak.errorRate,
      throughputKBps: peak.throughputKBps,
      utilizationPct: peak.utilization,
      brokenAt: peak.brokenAt,
      modeledP95Ms: peak.modeledP95Ms,
      recentSamples: s.metrics.map((m) => ({
        second: m.second,
        phase: m.phase,
        activeVUs: m.activeVUs,
        workers: m.workers,
        qps: m.qps,
        p50Ms: m.p50Ms,
        p95Ms: m.p95Ms,
        p99Ms: m.p99Ms,
        errorRate: m.errorRate,
        throughputKBps: m.throughputKBps,
        bandwidthUtilizationPct: m.bandwidthUtilizationPct,
      })),
    },
    findings,
    fixes,
    quotes: top.map((p) => selectedQuote(p, locale)),
  }
}
export type Report = ReturnType<typeof createReport>
export function reportSections(r: Report) {
  const {
    language,
    verdict: { baseline, projection, coverage: c },
    mission,
    load,
    audience: a,
  } = r
  const t = copyFor(language)
  const n = (v?: number, unit = '') => (v === undefined ? '—' : v.toLocaleString(language) + unit)
  const metric = (v: number | undefined, unit = '') => (c.hasTraffic ? n(v, unit) : '—')
  const format = (v: typeof baseline) => v.label + ' · ' + v.readiness + '/100'
  type Section = {
    id: 'launchReadiness' | 'telemetry' | 'testedPortrait' | 'expRadar' | 'projection'
    title: string
    rows: [string, string][]
  }
  const result: Section[] = [
    {
      id: 'launchReadiness',
      title: t('launchReadiness'),
      rows: [
        [t('approach'), mission.type + ' · ' + t(mission.sensitivity)],
        [t('date'), new Date(mission.started).toLocaleString(language, { timeZone: 'UTC' }) + ' UTC'],
        [t('baseline'), format(baseline)],
        [t('engineeringHealth') + ' (50%)', baseline.engineering + '/100'],
        [t('crowdVerdict') + ' (50%)', baseline.crowd + '/100'],
        [t('openBlockers'), n(baseline.blockers)],
        [t('issueList'), n(r.findings.length)],
        [t(c.http ? 'passRate' : 'squadPass'), n(c.passRate, '%')],
      ],
    },
    {
      id: 'telemetry',
      title: t('telemetry'),
      rows: [
        [t('requests'), metric(load.requests)],
        [t('peakQps'), metric(load.qps)],
        [t('peakP95'), metric(load.p95Ms, ' ms')],
        [t('peakErrors'), metric(Number((load.errorRate * 100).toFixed(2)), '%')],
        [t('peakBytes'), metric(load.throughputKBps, ' KB/s')],
        [t('saturation'), metric(load.utilizationPct, '%')],
        [t('peakVUs'), metric(load.brokenAt)],
      ],
    },
    {
      id: 'testedPortrait',
      title: t('testedPortrait'),
      rows: [
        [t('cohort'), n(a.count)],
        ...a.breakdown.map((d): [string, string] => [
          d.label,
          d.groups.map((g) => g.name + ' ' + n(g.count)).join(' · '),
        ]),
      ],
    },
    {
      id: 'expRadar',
      title: t('expRadar'),
      rows: [
        ...axes.map((k): [string, string] => [t(k), n(a.scores?.[k])]),
        [t('modeledNps'), n(a.nps)],
        [t('topStyle'), a.topStyle ? a.topStyle + ' · ' + n(a.favorable, '%') : '—'],
        [t('weakDrop'), n(a.weakDrop, '%')],
        ...funnelStages.map((k): [string, string] => [t(k), n(a.funnel?.[k])]),
      ],
    },
  ]
  if (projection.applied)
    result.splice(1, 0, {
      id: 'projection',
      title: t('projection'),
      rows: [
        [t('simulatedCount'), n(projection.applied)],
        [t('launchReadiness'), format(projection)],
        [t('retentionLift'), '+' + n(projection.retentionLift, ' ' + t('percentagePoints'))],
        [t('smoothness'), '+' + n(projection.smoothnessLift)],
        [t('aesthetics'), '+' + n(projection.aestheticsLift)],
        [t('faster'), n(projection.savedMs, ' ms')],
      ],
    })
  return result
}
const inline = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/([\\`*_{}[\]()|!~#])/g, '\\$1')
function block(text: string, language = 'text') {
  const delimiter = '`'.repeat(Math.max(3, ...Array.from(text.matchAll(/`+/g), (m) => m[0].length + 1)))
  return delimiter + language + '\n' + text + '\n' + delimiter
}
export function markdown(r: Report) {
  const t = copyFor(r.language)
  const lines = ['# Hamomo · ' + t('reportTitle'), inline(r.mission.name), t('privacyNote')]
  for (const section of reportSections(r)) {
    lines.push(
      '## ' + section.title,
      section.rows.map(([label, value]) => '- **' + inline(label) + '** · ' + inline(value)).join('\n'),
    )
  }
  if (r.verdict.coverage.limited) lines.push(t('incomplete'))
  lines.push(t('methodology'), t('projectionHint'))
  if (r.verdict.projection.applied) lines.push(t('forecastNote'))
  lines.push('## ' + t('roadmap'), t('reviewPatch'))
  for (const item of r.fixes) {
    const bug = r.findings.find((b) => b.id === item.bugId)
    lines.push(
      '### ' + (item.selected ? '☑ ' : '') + item.title,
      [item.severityLabel, item.priorityLabel, inline(item.context)].join(' · '),
    )
    if (bug) {
      lines.push(
        '**' + t('evidence') + '**',
        block([bug.url, bug.selector, bug.detail].filter(Boolean).join('\n')),
        '**' + t('repro') + '**',
        bug.steps.map((x, i) => i + 1 + '. ' + inline(x)).join('\n'),
      )
    }
    for (const q of item.quotes) lines.push('> ' + inline(q.author + ' · ' + q.text))
    lines.push(item.check, block(item.code, item.language))
  }
  lines.push('## ' + t('cohortQuotes'))
  for (const q of r.quotes) lines.push('> ' + inline(q.author + ' · ' + q.text))
  return lines.join('\n\n') + '\n'
}
export function patchPrompt(r: Report) {
  const t = copyFor(r.language)
  const plans = [...r.fixes.filter((p) => p.selected), ...r.fixes.filter((p) => !p.selected)].slice(
    0,
    6,
  )
  const context = plans.map((p) => {
    const b = r.findings.find((v) => v.id === p.bugId)
    return JSON.stringify({
      id: p.id,
      issue: p.title,
      priority: p.severityLabel,
      context: p.context.slice(0, 160),
      detail: b?.detail.slice(0, 190),
      steps: b?.steps.slice(-3).map((x) => x.slice(0, 96)),
      review: p.check,
    })
  })
  return [
    t('assistantTask'),
    r.mission.type + ' · ' + r.mission.name.slice(0, 160),
    t('peakP95') + ' ' + (r.verdict.coverage.hasTraffic ? r.load.p95Ms + ' ms' : '—'),
    ...context,
  ].join('\n')
}
export function downloadReport(report: Report, format: 'json' | 'md') {
  const data = format === 'md' ? markdown(report) : JSON.stringify(report, null, 2)
  const blob = new Blob([data], {
    type: (format === 'md' ? 'text/markdown' : 'application/json') + ';charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'hamomo-' + report.mission.started.slice(0, 10) + '-' + report.language + '.' + format
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 15000)
}
