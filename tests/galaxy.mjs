// Run after npm run build. This exercises the production site on loopback.
// Frame callbacks are measured separately from CDP's touch event rate.
import assert from 'node:assert/strict'
import { openShowcase } from './browser.mjs'

const { browser, url, close } = await openShowcase()
try {
  const page = await browser.newPage({
    locale: 'zh-CN',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'no-preference',
  })
  const issues = []
  page.on('pageerror', (error) => issues.push(error.message))
  // The animation clock and the worker can run at different rates. Count
  // distinct completed poses independently of the browser frame callbacks.
  await page.addInitScript(() => {
    const Base = globalThis.Worker
    globalThis.Worker = class extends Base {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', ({ data }) => {
          if (globalThis.trial?.active && Number.isFinite(data?.paintedAt)) {
            globalThis.trial.poses.add(data.paintedAt)
          }
        })
      }
    }
  })
  await page.goto(url + '#sky')
  const sky = page.locator('.observatory .stars[data-renderer]')
  await sky.waitFor()
  console.log(
    JSON.stringify({
      chromium: browser.version(),
      renderer: await sky.getAttribute('data-renderer'),
      width: 390,
      height: 844,
      dpr: 3,
    }),
  )
  const client = await page.context().newCDPSession(page)
  const send = (type, touchPoints) =>
    client.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints })
  async function start() {
    await page.evaluate(() => {
      const times = []
      const sample = (globalThis.trial = { times, active: true, poses: new Set() })
      function frame(now) {
        if (!sample.active) return
        times.push(now)
        globalThis.requestAnimationFrame(frame)
      }
      globalThis.requestAnimationFrame(frame)
    })
  }
  async function report(name, events) {
    const { times: stamps, draws } = await page.evaluate(() => {
      globalThis.trial.active = false
      return { times: globalThis.trial.times, draws: globalThis.trial.poses.size }
    })
    assert.ok(stamps.length > 1)
    const intervals = stamps
      .slice(1)
      .map((t, i) => t - stamps[i])
      .sort((a, b) => a - b)
    const duration = stamps.at(-1) - stamps[0]
    const fmt = (n) => Number(n.toFixed(2))
    console.log(
      JSON.stringify({
        name,
        events,
        workerPosesPerSecond: draws ? fmt((1000 * draws) / duration) : undefined,
        seconds: fmt(duration / 1000),
        fps: fmt((intervals.length * 1000) / duration),
        p95: fmt(intervals[Math.ceil(0.95 * intervals.length) - 1]),
        over35: intervals.filter((dt) => dt > 35).length,
      }),
    )
  }
  for (const mode of ['pinch', 'pan', 'pinch+pan', 'lens']) {
    await page.locator('.sky-home').tap()
    await page.waitForTimeout(900)
    function positions(elapsed) {
      const phase = (elapsed / 1900) * Math.PI * 2
      const span = 37 + 45 * (1 - Math.cos(phase))
      const cx = 195 + (mode !== 'pinch' ? 45 * Math.sin(phase * 2) : 0)
      const cy = 421 + (mode !== 'pinch' ? 107 * Math.sin(phase) : 0)
      return mode.includes('pinch')
        ? [
            { id: 1, x: cx - span, y: cy },
            { id: 2, x: cx + span, y: cy },
          ]
        : [{ id: 1, x: cx + 90 * Math.sin(2 * phase), y: cy }]
    }
    await send('Start', positions(0))
    if (mode === 'lens') await page.locator('[data-phenomenon=gravity]').waitFor()
    await start()
    const at = performance.now()
    let events = 0
    while (performance.now() - at < 5700) {
      await send('Move', positions(performance.now() - at))
      events++
    }
    await send('End', [])
    await report(mode, events)
    assert.equal(await page.locator('.star-panel').count(), 0)
  }
  for (const key of ['meteor', 'origin', 'voyager']) {
    await page.locator('.sky-home').tap()
    await page.locator('.sky-secrets').tap()
    await page.locator(`[data-egg="${key}"]`).tap()
    await page.locator(`[data-phenomenon="${key}"]`).waitFor()
    await page.waitForTimeout(1020)
    await start()
    await page.waitForTimeout(4120)
    await report(key)
  }
  assert.deepEqual(issues, [])
} finally {
  await close()
}
