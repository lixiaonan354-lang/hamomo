import { redact, type BugFinding } from '@hamomo/shared'
import type { Job } from '../orchestrator/service'
export function clean(job: Job, text: string) {
  const secrets = [...Object.values(job.input.headers ?? {}), job.input.advisor?.key ?? '']
  return redact(
    text,
    secrets.flatMap((v) => [v, v.replace(/^(Bearer|Basic)\s+/i, '')]),
  ).slice(0, 1800)
}
export function recordFinding(job: Job, data: Omit<BugFinding, 'id'>) {
  const bugs = job.report().bugs
  const detail = clean(job, data.detail) || data.kind
  if (
    bugs.length >= 80 ||
    bugs.some((b) => b.kind === data.kind && b.url === data.url && b.detail === detail)
  )
    return
  const id = 'QA-' + String(bugs.length + 1).padStart(2, '0')
  job.emit({
    type: 'bug_detected',
    bug: { ...data, id, detail, steps: data.steps.map((step) => clean(job, step)) },
  })
}
