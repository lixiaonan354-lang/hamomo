// Full-stack smoke for a local release or Compose container. Only the in-memory prototype is tested.
import assert from 'node:assert/strict'
import { withProduction } from './production.mjs'
async function smoke(origin) {
  const base = new URL(origin)
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname))
  const api = (route, init = {}) =>
    fetch(new URL(route, base), { signal: AbortSignal.timeout(55000), ...init })
  const html = await api('/')
  assert.ok(html.ok)
  assert.match(await html.text(), /name="hamomo-api"/)
  assert.equal((await (await api('/api/health')).json()).service, 'hamomo')
  const fixture =
    '<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body><main><h1>Hamomo · 灰模</h1><div class="wide" style="width:2000px">Sample</div></main><script>console.error("smoke-test visitor@example.org")</script></body></html>'
  const config = {
    mode: 'static',
    duration: 'rapid',
    target: 'prototype',
    mix: 'real',
    sensitivity: 'standard',
    profile: { category: 'saas', squadSize: 5, cohortSize: 1000 },
  }
  const started = Date.now()
  const res = await api('/api/missions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      config,
      files: [{ name: 'index.html', base64: Buffer.from(fixture).toString('base64') }],
    }),
  })
  assert.equal(res.status, 202)
  const id = (await res.json()).id
  const endpoint = '/api/missions/' + id
  const stream = await api(endpoint + '/stream')
  const events = await stream.text()
  const report = await (await api(endpoint)).json()
  assert.equal(report.stage, 'completed', JSON.stringify(report.notices))
  assert.match(events, /society_post/)
  assert.match(events, /fix_plans/)
  assert.equal(report.experience.overall.count, 1000)
  assert.equal(report.metrics.length, 0)
  const audits = report.explorers.filter((step) => step.action === 'audit')
  assert.equal(audits.length, config.profile.squadSize)
  assert.ok(audits.every((step) => step.status === 200 && step.ux?.content && step.ux.loaded))
  assert.ok(report.notices.includes('loadSkipped'))
  assert.doesNotMatch(events + JSON.stringify(report), /visitor@example\.org/)
  assert.ok(report.bugs.some((b) => b.detail === 'smoke-test [email]'))
  assert.equal(report.plans.filter((p) => p.bugId).length, report.bugs.length)
  const issue = report.bugs.find((b) => b.kind === 'overflow')
  assert.equal(issue?.selector, '.wide')
  const screenshot = await api(issue.screenshot)
  assert.equal(screenshot.headers.get('content-type'), 'image/jpeg')
  const jpg = Buffer.from(await screenshot.arrayBuffer())
  assert.equal(jpg.subarray(0, 2).toString('hex'), 'ffd8')
  assert.ok(report.plans.some((p) => p.bugId === issue.id && p.code.includes('.wide')))
  console.log(
    JSON.stringify({
      id,
      elapsedMs: Date.now() - started,
      steps: report.explorers.length,
      artifacts: jpg.length,
      bugs: report.bugs.length,
      posts: report.posts.length,
      fixes: report.plans.length,
    }),
  )
}
if (process.env.HAMOMO_URL) await smoke(process.env.HAMOMO_URL)
else await withProduction(smoke)
