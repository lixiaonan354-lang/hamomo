import {
  citizenById,
  describe,
  redact,
  type ActionableFixPlan,
  type Locale,
  type ReportSnapshot,
  type coverage,
} from '@hamomo/shared'
import { copyFor, type VerdictKey } from './language'

export function scopeMessage(
  mode: ReportSnapshot['config']['mode'],
  c: ReturnType<typeof coverage>,
): VerdictKey {
  if (!c.available) return 'noCoverage'
  if (mode === 'api') return 'limitedAPI'
  if (mode === 'static') return 'limitedStatic'
  return c.clicks ? (c.scorable ? 'rubric' : 'incomplete') : 'scopeOnly'
}

// Keep observed findings in limited runs. Avoid turning model-only recommendations
// or older predictions into apparent defects when only a page load was checked.
export function supportedPlans(s: ReportSnapshot, plans: ActionableFixPlan[], scorable: boolean) {
  if (s.config.duration === 'demo' || scorable) return plans
  return plans.filter((p) => p.bugId && s.bugs.some((b) => b.id === p.bugId))
}

export function browserRuns(s: ReportSnapshot) {
  if (s.config.duration === 'demo' || s.config.mode === 'api') return []
  const runs = new Map<string, ReportSnapshot['explorers']>()
  for (const step of s.explorers) {
    const group = runs.get(step.citizenId)
    if (group) group.push(step)
    else runs.set(step.citizenId, [step])
  }
  return [...runs].map(([id, steps]) => {
    const audit = steps.find((e) => e.action === 'audit')
    const clicks = steps.filter((e) => e.action === 'click').length
    const p = citizenById(id)
    return {
      id: p?.id ?? redact(id),
      device: p?.device,
      steps: steps.length,
      clicks,
      scrolls: steps.filter((e) => e.action === 'scroll').length,
      audited: Boolean(audit),
      visualLimit: steps.find((step) => step.visualLimit)?.visualLimit,
      status: audit?.status,
      loaded: audit?.ux?.loaded,
      loadMs: audit?.ux?.loaded === false ? undefined : audit?.timing?.load,
      transferredBytes: audit?.timing?.bytes,
      content: audit?.ux?.content,
      changed: clicks ? audit?.ux?.changed : undefined,
      layoutShift: audit?.ux?.layoutShift,
      longestTaskMs: audit?.ux?.longestTaskMs,
      overflow: audit?.ux?.overflow,
      contrast: audit?.ux?.contrast,
      unlabelled: audit?.ux?.unlabelled,
    }
  })
}

export function browserRows(runs: ReturnType<typeof browserRuns>, locale: Locale): [string, string][] {
  const t = copyFor(locale)
  return runs.map((run) => {
    const label = [run.id, run.device && describe(run.device, locale)].filter(Boolean).join(' · ')
    const text = [
      run.status !== undefined && 'HTTP ' + run.status,
      !run.audited && t('missingAudit'),
      run.loaded === false && t('loadIncomplete'),
      run.content === false && t('blankPage'),
      run.loadMs !== undefined && run.loadMs.toLocaleString(locale) + ' ms',
      t('observedSteps') + ' ' + run.steps,
      t('clickCount') + ' ' + run.clicks,
      run.scrolls > 0 && t('scroll') + ' ' + run.scrolls,
    ]
    return [
      label,
      [text.filter(Boolean).join(' · '), run.visualLimit && t(run.visualLimit)]
        .filter(Boolean)
        .join(' · '),
    ]
  })
}
