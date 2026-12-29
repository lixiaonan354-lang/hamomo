import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { withProduction } from './production.mjs'
import { once } from 'node:events'
// The test target is intentionally fixed to an ephemeral loopback fixture.
// Only the browser phase follows the two deliberately slow and failed requests.
export async function localLoad() {
  const site = createServer((req, res) => {
    if (req.url === '/unavailable') {
      res.writeHead(500)
      res.end('fixture')
      return
    }
    if (req.url === '/slow') {
      setTimeout(() => res.end('response'), 400)
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(`<!doctype html><html><head><title>River learning</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{font-family:system-ui;margin:0;background:#f4f7ff;color:#162034}header{display:flex;justify-content:space-between;padding:30px 6%;background:white}main{padding:56px 6%;width:1000px;background:linear-gradient(130deg,#d6cfff,#e2edff)}h1{font-size:40px}button{background:#412cbd;color:white;padding:14px;border:none;border-radius:12px}</style></head><body><header><strong>River learning</strong> My courses</header>
 <main class="welcome"><h1>Continue learning</h1><p>Practice and review your favorite topics.</p><button type="button" aria-expanded="false">My courses</button></main>
 <script>console.error('Demo notice: failed to load the course list');fetch('/unavailable');fetch('/slow');throw new TypeError("Cannot read properties of null (reading 'title')")</script>
 </body></html>`)
  })
  site.listen(0, '127.0.0.1')
  await once(site, 'listening')
  try {
    return await withProduction(async (origin) => {
      const url = origin + '/api/missions'
      const signal = AbortSignal.timeout(180000)
      const target = 'http://127.0.0.1:' + site.address().port
      const config = {
        mode: 'url',
        profile: { category: 'education', cohortSize: 10000, squadSize: 6 },
        duration: 'rapid',
        mix: 'real',
        sensitivity: 'standard',
        target,
      }
      const started = performance.now()
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ config }),
        signal,
      })
      assert.equal(res.status, 202)
      const { id } = await res.json()
      const stream = await fetch(url + '/' + id + '/stream', { signal })
      const events = await stream.text()
      const report = await (await fetch(url + '/' + id, { signal })).json()
      const messages = events
        .split('\n')
        .filter((line) => line.startsWith('data: '))
        .map((line) => JSON.parse(line.slice(6)))
      const stages = messages
        .filter((event) => event.type === 'stage_change')
        .map((event) => event.stage)
      const details = JSON.stringify({
        stages,
        finalEvent: messages.at(-1)?.type,
        savedStage: report.stage,
        reason: report.notices,
        ticks: report.peak?.ticks,
      })
      assert.equal(report.stage, 'completed', details)
      assert.equal(messages.at(-1)?.type, 'completed', details)
      assert.equal(
        messages.filter((event) => event.type === 'load_tick').length,
        report.peak.ticks,
        details,
      )
      assert.ok(report.metrics.length >= 80)
      const phases = [...new Set(report.metrics.map((row) => row.phase))]
      assert.deepEqual(phases, ['warmup', 'steady', 'spike'])
      assert.ok(report.bugs.some((b) => b.kind === 'http' && b.status === 500))
      const shot = report.bugs.find((b) => b.kind === 'overflow' && b.screenshot)?.screenshot
      assert.ok(shot)
      const image = await fetch(origin + shot, { signal })
      assert.equal(image.headers.get('content-type'), 'image/jpeg')
      const jpeg = Buffer.from(await image.arrayBuffer())
      assert.equal(jpeg.subarray(0, 2).toString('hex'), 'ffd8')
      const { peak } = report
      assert.equal(
        peak.requests,
        report.metrics.reduce((n, m) => n + m.requests, 0),
      )
      assert.ok(report.metrics.every((m) => m.workers <= 8))
      return {
        seconds: Number(((performance.now() - started) / 1000).toFixed(2)),
        steps: report.explorers.length,
        explorers: new Set(report.explorers.map((step) => step.citizenId)).size,
        findings: report.bugs.map((b) => b.kind),
        jpegBytes: jpeg.length,
        citizens: report.experience.overall.count,
        posts: report.posts.length,
        fixes: report.plans.length,
        phases,
        peak,
        meanRequestsPerSecond: Number((peak.requests / peak.ticks).toFixed(2)),
      }
    })
  } finally {
    site.closeAllConnections()
    site.close()
  }
}
