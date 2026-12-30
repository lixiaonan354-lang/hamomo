import { pause, type ExplorerStep } from '@hamomo/shared'
import type { Request } from 'playwright'

const visual = new Set(['image', 'font', 'script', 'stylesheet'])
type Asset = Pick<Request, 'url' | 'resourceType'>
const quietMs = 240
const budgetMs = 6000

// Public GETs can be queued for several seconds after a SPA's load event.
// Follow the browser's own requests. Never enumerate URLs or start probes.
export class VisualAssets {
  private readonly pending = new Set<Asset>()
  private readonly skipped = new Set<string>()
  private lastEvent = 0
  private limited = false
  private untracked = false

  begin = (request: Asset) => {
    if (!visual.has(request.resourceType())) return
    if (this.pending.size < 45) this.pending.add(request)
    else this.untracked = true
    this.lastEvent = performance.now()
  }
  end = (request: Asset) => {
    if (this.pending.delete(request)) this.lastEvent = performance.now()
  }

  restrict(request: Asset) {
    if (!visual.has(request.resourceType())) return
    this.end(request)
    this.limited = true
    if (request.resourceType() !== 'image') return
    const url = request.url()
    if (this.skipped.size < 45 && url.length <= 4096) this.skipped.add(url)
    else this.untracked = true
  }

  // Avoid attributing Hamomo's own policy decisions to a target.
  excluded(url: string) {
    return this.untracked || this.skipped.has(url)
  }

  async settle(signal: AbortSignal): Promise<ExplorerStep['visualLimit']> {
    const start = performance.now()
    while (true) {
      signal.throwIfAborted()
      const now = performance.now()
      const left = start + budgetMs - now
      const quiet = now - Math.max(this.lastEvent, start)
      if (!this.pending.size && quiet >= quietMs)
        return this.limited || this.untracked ? 'assetsRestricted' : undefined
      if (left <= 0) return 'assetsPending'
      await pause(Math.min(left, this.pending.size ? 80 : quietMs - quiet), signal)
    }
  }
}
