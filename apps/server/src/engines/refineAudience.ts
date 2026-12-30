import { alignTest, keywords, recommend } from '@hamomo/shared'
import type { Page } from 'playwright'
import type { Job } from '../orchestrator/service'

// The preflight is intentionally script-free. Reuse the first real, authorized
// browser visit for a client-rendered site. Never launch a second navigation.
export async function refineAudience(job: Job, page: Pick<Page, 'evaluate'>) {
  const { config, pilotId } = job.report()
  const { profile } = config
  if (
    !profile.adaptive ||
    profile.category !== 'general' ||
    config.mode !== 'url' ||
    !config.readOnly ||
    !config.authorized ||
    !job.validated.target ||
    job.validated.target.local ||
    config.duration === 'demo' ||
    pilotId ||
    job.signal.aborted
  )
    return
  const labels = await page
    .evaluate(() => {
      const skip =
        '[data-private],input,textarea,select,[autocomplete],[contenteditable],[hidden],[aria-hidden="true"]'
      const top = [document.title.slice(0, 256)],
        navigation: string[] = []
      for (const el of Array.from(
        document.querySelectorAll<HTMLElement>('h1,h2,nav a,main button,[role="heading"]'),
      ).slice(0, 64)) {
        if (el.closest(skip) || el.querySelector(skip) || !el.getClientRects().length) continue
        const label = el.innerText?.trim().slice(0, 160)
        if (!label) continue
        if (el.matches('h1,[aria-level="1"]')) top.push(label)
        else navigation.push(label)
      }
      return { top: top.join(' ').slice(0, 1024), navigation: navigation.join(' ').slice(0, 8192) }
    })
    .catch(() => undefined)
  if (
    !labels ||
    job.signal.aborted ||
    typeof labels.top !== 'string' ||
    typeof labels.navigation !== 'string'
  )
    return
  // Only the matched category and role IDs can reach the stream and database.
  const rec = recommend(keywords(labels.navigation), '', keywords(labels.top))
  if (!rec.category || rec.confidence !== 'clear') return
  const updated = {
    ...profile,
    category: rec.category,
    roles: profile.roles.length ? profile.roles : rec.roles,
  }
  const pilot = job.alignment.representativeSquad[0]
  if (!pilot) return
  const aligned = alignTest({ ...config, profile: updated })
  aligned.representativeSquad = [
    pilot,
    ...aligned.representativeSquad.filter((p) => p.id !== pilot.id),
  ].slice(0, updated.squadSize)
  job.alignment = aligned
  job.emit({ type: 'audience_refined', pilotId: pilot.id, profile: updated })
}
