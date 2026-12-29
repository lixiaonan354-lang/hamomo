import { generatePlans } from '@hamomo/shared'
import type { Job } from '../orchestrator/service'
import { advise } from '../services/advisor'

export async function fixAdvisor(job: Job) {
  job.signal.throwIfAborted()
  const report = job.report()
  const plans = generatePlans(report, job.validated.endpoints)
  const focus = plans[0]
  const code =
    focus &&
    (await advise(job, 'patch', {
      issue: focus.kind,
      language: focus.language,
      severity: focus.severity,
      status: report.bugs.find((b) => b.id === focus.bugId)?.status ?? 0,
      mode: report.config.mode,
      p95Ms: report.peak.p95Ms,
      errorRate: report.peak.errorRate,
      convenience: report.experience?.overall.scores.convenience ?? 0,
    }))
  job.signal.throwIfAborted()
  job.emit({
    type: 'fix_plans',
    plans,
    suggestion: focus && code ? { planId: focus.id, code } : undefined,
  })
}
