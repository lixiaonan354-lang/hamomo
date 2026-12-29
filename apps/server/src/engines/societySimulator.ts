import { community, coverage, experience, pause } from '@hamomo/shared'
import type { Job } from '../orchestrator/service'

export async function societySimulator(job: Job) {
  const {
    signal,
    emit,
    alignment: { societyCohort },
  } = job
  signal.throwIfAborted()
  const report = job.report()
  // A navigation attempt or an HTTP error page is not evidence of a usable product.
  if (!coverage(report).available) {
    emit({ type: 'notice', code: 'noEvidence' })
    return
  }
  emit({ type: 'experience', experience: experience(report, societyCohort) })
  const posts = community(report, societyCohort)
  const start = Date.now()
  for (const [i, post] of posts.entries()) {
    await pause(Math.max(0, start + ((i + 1) * 1850) / posts.length - Date.now()), signal)
    emit({ type: 'society_post', post })
    if (i % 3 === 0) emit({ type: 'progress', value: 84 + Math.floor((10 * i) / posts.length) })
  }
}
