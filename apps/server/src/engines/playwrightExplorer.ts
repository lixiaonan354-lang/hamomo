import { existsSync } from 'node:fs'
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright'
import { cleanUrl, type BugFinding, type CitizenPersona, type ExplorerStep } from '@hamomo/shared'
import type { Job } from '../orchestrator/service'
import { Rejected } from '../security/targetGuard'
import { VisualAssets } from './visualAssets'
import { ProxyFailure, type Transport } from '../security/transport'
import { advise } from '../services/advisor'
import { clean, recordFinding, suppressCaptures } from './evidence'
import { auditDom, screenStats } from './domAudit'
import { refineAudience } from './refineAudience'
import { exercise } from './interaction'
import { viewports, speed, ua } from './profiles'

export function chromiumPath() {
  if (process.env.HAMOMO_CHROMIUM) return process.env.HAMOMO_CHROMIUM
  return [chromium.executablePath(), '/usr/bin/chromium', '/usr/bin/google-chrome'].find((path) =>
    existsSync(path),
  )
}
export async function launchBrowser() {
  return chromium.launch({
    executablePath: chromiumPath(),
    headless: true,
    timeout: 15000,
    args: [
      '--disable-background-networking',
      '--disable-sync',
      '--disable-component-update',
      '--disable-quic',
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
      '--host-resolver-rules=MAP * ~NOTFOUND',
      '--proxy-server=http://127.0.0.1:1',
      '--proxy-bypass-list=<-loopback>',
    ],
  })
}
async function intercept(
  ctx: BrowserContext,
  client: Transport,
  signal: AbortSignal,
  person: CitizenPersona,
  controller: AbortController,
  assets?: VisualAssets,
) {
  if (assets) {
    ctx.on('request', assets.begin)
    ctx.on('requestfinished', assets.end)
    ctx.on('requestfailed', assets.end)
  }
  await ctx.routeWebSocket(/.*/, (socket) => socket.close())
  await ctx.route('**/*', async (route) => {
    try {
      const request = route.request(),
        method = request.method()
      const url = new URL(request.url())
      if (!client.allows(url) || (method !== 'GET' && method !== 'HEAD')) {
        assets?.restrict(request)
        await route.abort('blockedbyclient')
        return
      }
      const result = await client.fetch(url, { method, signal, userAgent: ua(person.device) })
      await route.fulfill({ status: result.status, headers: result.headers, body: result.body })
    } catch (error) {
      if (error instanceof ProxyFailure) controller.abort(error)
      if (assets && error instanceof Rejected) {
        assets.restrict(route.request())
        await route.abort('blockedbyclient').catch(() => {})
        return
      }
      await route.abort('failed').catch(() => {})
    }
  })
  await ctx.addInitScript(() => {
    const marks = window as Window & {
      __hamomoShift?: number
      __hamomoTask?: number
    }
    const types = PerformanceObserver.supportedEntryTypes ?? []
    if (types.includes('layout-shift')) {
      marks.__hamomoShift = 0
      let first = -Infinity,
        last = -Infinity,
        value = 0
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) {
          if ((entry as PerformanceEntry & { hadRecentInput: boolean }).hadRecentInput) continue
          if (entry.startTime - last >= 1000 || entry.startTime - first >= 5000) {
            value = 0
            first = entry.startTime
          }
          last = entry.startTime
          value += (entry as PerformanceEntry & { value: number }).value
          marks.__hamomoShift = Math.max(marks.__hamomoShift ?? 0, value)
        }
      }).observe({ type: 'layout-shift', buffered: true })
    }
    if (types.includes('longtask')) {
      marks.__hamomoTask = 0
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) {
          marks.__hamomoTask = Math.max(marks.__hamomoTask ?? 0, Math.round(entry.duration))
        }
      }).observe({ type: 'longtask', buffered: true })
    }
    try {
      new PerformanceObserver((entries) => {
        const mark = entries.getEntries().at(-1)
        if (mark) (window as Window & { __hamomoLcp?: number }).__hamomoLcp = mark.startTime
      }).observe({ type: 'largest-contentful-paint', buffered: true })
    } catch {
      /* Older engines use paint timing as a fallback. */
    }
  })
}
async function capture(page: Page, job: Job) {
  if (suppressCaptures(job)) return
  try {
    const jpeg = await page.screenshot({
      type: 'jpeg',
      quality: 72,
      animations: 'disabled',
      scale: 'css',
      timeout: 3000,
      maskColor: '#939BB6',
      mask: [page.locator('input,textarea,[contenteditable="true"],[data-private],[autocomplete]')],
    })
    return job.artifact(jpeg)
  } catch {
    return
  }
}
type Observation = Pick<BugFinding, 'kind' | 'detail' | 'selector' | 'status' | 'url'>
async function explore(
  job: Job,
  client: Transport,
  browser: Browser,
  p: CitizenPersona,
  index: number,
) {
  const viewport = viewports[p.device]
  const sub = await browser.newContext({
    viewport,
    isMobile: viewport.width < 1000,
    hasTouch: viewport.width < 1000,
    userAgent: ua(p.device),
    locale: p.language,
    serviceWorkers: 'block',
    acceptDownloads: false,
    permissions: [],
    ignoreHTTPSErrors: false,
  })
  const controller = new AbortController()
  const signal = AbortSignal.any([job.signal, controller.signal])
  const start = performance.now()
  const paths = [...(job.validated.assets?.files.keys() ?? [])]
  const images = job.validated.assets?.images
  const target = images ? new URL(paths[index % paths.length]!, client.url) : client.url
  const url = cleanUrl(target.href)
  const observations: Observation[] = []
  const steps: string[] = []
  let transferred = 0
  const push = (item: Observation) => {
    if (observations.length < 16)
      observations.push({ ...item, detail: item.detail.slice(0, 8192), url: item.url.slice(0, 4096) })
  }
  const record = (action: ExplorerStep['action'], detail?: string, extra?: Partial<ExplorerStep>) => {
    const at = Math.round(performance.now() - start)
    const label = detail ? clean(job, detail) : undefined
    steps.push(action.toUpperCase() + ' ' + (label ?? '') + ' @' + at + 'ms')
    job.emit({ type: 'explorer_step', step: { action, at, citizenId: p.id, detail: label, ...extra } })
  }
  let page: Page | undefined
  let shot: string | undefined
  let navigated = false
  try {
    const visual = client.local ? undefined : new VisualAssets()
    await intercept(sub, client, signal, p, controller, visual)
    page = await sub.newPage()
    page.setDefaultTimeout(3200)
    const session = await sub.newCDPSession(page)
    const net = speed[p.networkTier]
    await session.send('Network.enable')
    await session.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: net.latency,
      downloadThroughput: net.mbps * 125000,
      uploadThroughput: net.mbps * 62500,
    })
    session.on('Network.loadingFinished', (e) => {
      transferred += e.encodedDataLength
    })
    page.on('dialog', (d) => void d.dismiss().catch(() => {}))
    page.on('popup', (popup) => void popup.close().catch(() => {}))
    page.on('pageerror', (error) =>
      push({ kind: 'javascript', detail: error.stack || error.message, url }),
    )
    page.on('console', (entry) => {
      if (entry.type() === 'error' && !entry.text().startsWith('Failed to load resource'))
        push({ kind: 'console', detail: entry.text(), url })
    })
    page.on('requestfailed', (req) => {
      try {
        if (
          client.allows(new URL(req.url())) &&
          !req.failure()?.errorText.includes('BLOCKED_BY_CLIENT')
        )
          push({
            kind: 'http',
            detail: req.method() + ' ' + (req.failure()?.errorText ?? 'ERR_FAILED'),
            url: cleanUrl(req.url()),
          })
      } catch {
        /* Ignore non-URL browser protocols. */
      }
    })
    page.on('response', (res) => {
      if (res.status() >= 400)
        push({
          kind: 'http',
          status: res.status(),
          detail: res.request().method() + ' ' + cleanUrl(res.url()) + ' → ' + res.status(),
          url: cleanUrl(res.url()),
        })
    })
    record('navigate', url)
    const documentResponse = await page.goto(target.href, {
      waitUntil: 'domcontentloaded',
      timeout: 12000,
    })
    navigated = true
    await page.waitForLoadState('load', { timeout: 3500 }).catch(() => {})
    // Preserve local interaction timing. Throttled public pages can mount
    // their first images and styles asynchronously after the load event.
    if (!visual) await page.waitForTimeout(120)
    const visualLimit = await visual?.settle(signal)
    if (visualLimit) job.emit({ type: 'notice', code: visualLimit })
    signal.throwIfAborted()
    const before = await auditDom(page)
    if (index === 0 && !client.local && documentResponse?.ok() && before.loaded && before.content)
      await refineAudience(job, page)
    if (before.overflow)
      push({
        kind: 'overflow',
        detail: 'scrollWidth ' + before.width + 'px > clientWidth ' + before.viewport + 'px',
        selector: before.selector,
        url,
      })
    if (before.broken && !visual?.excluded(before.broken))
      push({ kind: 'image', detail: 'naturalWidth = 0', url: cleanUrl(before.broken) })
    if (before.unlabelled && !images)
      push({ kind: 'accessibility', detail: 'missing labels / alt = ' + before.unlabelled, url })
    if (before.contrast)
      push({ kind: 'contrast', detail: 'WCAG AA < threshold × ' + before.contrast, url })
    shot = await capture(page, job)
    record('inspect', undefined, { screenshot: shot, visualLimit })
    let clicks = 0,
      changed = false
    if (!images) {
      const result = await exercise(
        page,
        p,
        client.local && !job.input.config.readOnly,
        job.input.focus ?? '',
        async (action, detail) => record(action, detail),
      ).catch(() => ({ clicks: 0, changed: false }))
      clicks = result.clicks
      changed = result.changed
    }
    const after = await auditDom(page)
    if (!before.overflow && after.overflow)
      push({
        kind: 'overflow',
        detail: 'scrollWidth ' + after.width + 'px > clientWidth ' + after.viewport + 'px',
        selector: after.selector,
        url,
      })
    const timing = { ...after.timing, bytes: Math.max(transferred, after.timing.bytes) }
    const stats = images ? await screenStats(page) : undefined
    if (images && !stats) throw Error('invalidUpload')
    const ux = {
      contrast: stats ? (stats.contrast < 20 ? 1 : 0) : after.contrast,
      unlabelled: images ? 0 : after.unlabelled,
      density: stats ? stats.edges : after.density,
      clicks,
      changed,
      content: after.content || !!stats,
      loaded: after.loaded,
      overflow: before.overflow || after.overflow,
      layoutShift: after.layoutShift,
      longestTaskMs: after.longestTaskMs,
    }
    const impression =
      index === 0
        ? await advise(job, 'impression', {
            device: p.device,
            network: p.networkTier,
            locale: p.language,
            style: p.aestheticPreference,
            patience: p.patienceSeconds,
            load: timing.load,
            contrast: ux.contrast,
            unlabelled: ux.unlabelled,
            density: ux.density,
            clicks,
          })
        : undefined
    const finalShot = clicks || observations.length !== 0 ? await capture(page, job) : undefined
    signal.throwIfAborted()
    record('audit', undefined, {
      status: documentResponse?.status() ?? 0,
      screenshot: finalShot ?? shot,
      visualLimit,
      timing,
      ux: { ...ux, impression: impression?.slice(0, 1000) },
    })
  } catch (e) {
    if (job.signal.aborted) throw e
    if (navigated) job.emit({ type: 'notice', code: 'auditInterrupted' })
    else if (!observations.length)
      push({
        kind: 'http',
        detail:
          e instanceof Error && e.name === 'TimeoutError' ? 'Navigation timeout' : 'Page unavailable',
        url,
      })
  } finally {
    if (!signal.aborted)
      for (const finding of observations)
        recordFinding(job, { ...finding, steps: steps.slice(), citizenId: p.id, screenshot: shot })
    controller.abort()
    await sub.close().catch(() => {})
  }
  if (controller.signal.reason instanceof ProxyFailure) throw controller.signal.reason
}
// Small containers can visit the same profiles one at a time. A deployment
// setting must never increase the one-worker ceiling for public websites.
export function browserWorkers(local: boolean, lowMemory = process.env.HAMOMO_LOW_MEMORY === '1') {
  return local && !lowMemory ? 3 : 1
}
export async function playwrightExplorer(job: Job, client: Transport, launch = launchBrowser) {
  job.signal.throwIfAborted()
  const browser = await launch().catch(() => undefined)
  if (!browser) {
    job.emit({ type: 'notice', code: 'browserMissing' })
    return false
  }
  const close = () => {
    void browser.close().catch(() => {})
  }
  job.signal.addEventListener('abort', close, { once: true })
  let index = 0,
    done = 0
  // A public run has one worker. Only the unvisited seats may change after the pilot.
  const squad = () => job.alignment.representativeSquad
  const worker = async () => {
    while (index < squad().length) {
      job.signal.throwIfAborted()
      if (!client.local && client.remaining <= 8) break
      const i = index++
      await explore(job, client, browser, squad()[i]!, i)
      job.emit({ type: 'progress', value: Math.round(5 + (25 * ++done) / squad().length) })
    }
  }
  try {
    if (suppressCaptures(job)) job.emit({ type: 'notice', code: 'privateImages' })
    const results = await Promise.allSettled(
      Array.from({ length: browserWorkers(client.local) }, worker),
    )
    job.signal.throwIfAborted()
    const firstError = results.find((r) => r.status === 'rejected')
    if (firstError) throw firstError.reason
    return true
  } finally {
    job.signal.removeEventListener('abort', close)
    await browser.close().catch(() => {})
  }
}
