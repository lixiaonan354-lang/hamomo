import { cleanUrl, redact, type BugFinding, type Submission } from '@hamomo/shared'
import type { Job } from '../orchestrator/service'

export function scrub(input: Submission, text: string) {
  const values = [...Object.values(input.headers ?? {}), input.advisor?.key ?? '']
  if (input.config.mode !== 'static') {
    const url = URL.parse(input.config.target)
    // Cover credentials echoed by application logs without hiding every timestamp
    // when an ordinary query contains a pagination index.
    if (url)
      for (const [name, value] of url.searchParams) {
        if (value.length >= 4 || /key|pass|session|sign|secret|token|code|auth/i.test(name))
          values.push(value)
      }
  }
  return redact(
    text,
    values.flatMap((v) => [v, v.replace(/^(Bearer|Basic)\s+/i, '')]),
  ).slice(0, 1800)
}
export function clean(job: Job, text: string) {
  return scrub(job.input, text)
}
export function suppressCaptures(job: Job) {
  return Boolean(job.validated.target?.url.search || Object.keys(job.input.headers ?? {}).length)
}
export function recordFinding(job: Job, data: Omit<BugFinding, 'id'>) {
  const bugs = job.report().bugs
  const detail = clean(job, data.detail).trim() || data.kind
  const url = clean(job, cleanUrl(data.url))
  if (
    bugs.length >= 80 ||
    bugs.some((b) => b.kind === data.kind && b.url === url && b.detail === detail)
  )
    return
  const id = 'QA-' + String(bugs.length + 1).padStart(2, '0')
  job.emit({
    type: 'bug_detected',
    bug: {
      ...data,
      id,
      detail,
      url,
      selector: data.selector ? clean(job, data.selector) : undefined,
      steps: data.steps.map((step) => clean(job, step)),
    },
  })
}
