import { fixAdvisor } from './fixAdvisor'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { beforeAll, afterAll, expect, it, vi } from 'vitest'
import {
  advance,
  align,
  coverage,
  simulate,
  makeReport,
  scenarioConfig,
  ReportSnapshotSchema,
  type Submission,
  type ReportSnapshot,
} from '@hamomo/shared'
import { buildApp } from '../app'
import { type Job } from '../orchestrator/service'
import { validateSubmission } from '../security/targetGuard'
import { ProxyFailure, Transport } from '../security/transport'
import { summarize, loadSwarm } from './loadSwarm'
import { launchBrowser, playwrightExplorer } from './playwrightExplorer'
import { realRunner } from './runner'
import { extractReply, providerRequest } from '../services/advisor'
let origin = ''
let foreign = 0
const fixture = createServer((req, res) => {
  if (req.url === '/controls') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(
      '<!doctype html><main><details><summary>More details</summary><p>Ready</p></details><input hidden><div style="display:none"><button></button><span style="color:#eee;background:#eee">Invisible</span></div><label>Name<input type="text"></label><button type="button" aria-label="Tools"></button><img alt="" hidden></main>',
    )
    return
  }
  if (req.url === '/err') {
    res.statusCode = 500
    res.end('Oops')
    return
  }
  if (req.url === '/slow') {
    setTimeout(() => res.end('slow'), 400)
    return
  }
  if (req.url === '/miss') {
    res.statusCode = 404
    res.end()
    return
  }
  if (req.url === '/forbidden') {
    foreign++
    res.end('Blocked')
    return
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fixture</title></head>
 <body><h1>Test room</h1><div class="too-wide" style="width:1900px;background:#eee;color:#eee">Title</div>
 <input type="text"><button type="button" aria-expanded="false">More</button><img src="/miss">
 <script>console.error('fixture-console'); fetch('/err');fetch('/slow');fetch('http://localhost:'+location.port+'/forbidden').catch(()=>{});throw new TypeError('fixture failure')</script></body></html>`)
})
beforeAll(async () => {
  fixture.listen(0, '127.0.0.1')
  await once(fixture, 'listening')
  const a = fixture.address()
  if (!a || typeof a === 'string') throw Error()
  origin = 'http://127.0.0.1:' + a.port
})
afterAll(async () => {
  fixture.closeAllConnections()
  await new Promise<void>((resolve) => fixture.close(() => resolve()))
})
function input(): Submission {
  const base = scenarioConfig('campus')
  return {
    config: {
      ...base,
      target: origin + '/',
      scenario: undefined,
      duration: 'rapid',
      readOnly: false,
      profile: { ...base.profile, squadSize: 5 },
    },
  }
}
async function jobOf(submission = input()) {
  const validated = await validateSubmission(submission)
  const abort = new AbortController()
  let report = makeReport(submission.config, 'test')
  const job: Job = {
    input: submission,
    validated,
    alignment: align(submission.config.profile),
    signal: abort.signal,
    emit: (e) => {
      report = advance(report, e)
    },
    report: () => report,
    artifact: () => undefined,
  }
  return { job, abort, client: new Transport(validated) }
}
it('measures real local endpoints and cancels every worker', async () => {
  const data = input()
  data.config.mode = 'api'
  data.spec = 'GET /slow\nGET /err'
  const { job, client } = await jobOf(data)
  await loadSwarm(job, client, 3)
  const metrics = job.report().metrics
  expect(metrics).toHaveLength(3)
  expect(metrics.some((m) => m.p95Ms >= 380 && m.errorRate > 0 && m.breaking)).toBe(true)
  expect(metrics.some((m) => m.qps > 0)).toBe(true)
  expect(job.report().bugs.some((b) => b.status === 500)).toBe(true)
  expect(client.busy).toBe(0)
  const cancel = await jobOf(data)
  const run = loadSwarm(cancel.job, cancel.client, 90)
  cancel.abort.abort()
  await expect(run).rejects.toThrow()
  expect(cancel.client.busy).toBe(0)
}, 11000)
it('collects real browser evidence, streams a connected mission and protects image access', async () => {
  const app = buildApp(undefined, { runner: realRunner({ loadSeconds: 2 }) })
  try {
    const created = await app.inject({ url: '/api/missions', method: 'POST', payload: input() })
    expect(created.statusCode).toBe(202)
    const id = created.json<ReportSnapshot>().id
    const stream = await app.inject('/api/missions/' + id + '/stream')
    expect(stream.body).toContain('explorer_step')
    const result = await app.inject('/api/missions/' + id)
    const report = ReportSnapshotSchema.parse(result.json())
    expect(report.stage).toBe('completed')
    expect(report.notices).not.toContain('browserMissing')
    expect(new Set(report.explorers.map((step) => step.citizenId)).size).toBe(5)
    const kinds = report.bugs.map((b) => b.kind)
    expect(kinds).toEqual(
      expect.arrayContaining([
        'console',
        'javascript',
        'overflow',
        'http',
        'accessibility',
        'image',
        'contrast',
      ]),
    )
    expect(report.bugs.some((b) => b.status === 500)).toBe(true)
    expect(report.experience?.overall.count).toBe(report.config.profile.cohortSize)
    expect(report.plans?.filter((p) => p.bugId)).toHaveLength(report.bugs.length)
    expect(report.posts.some((p) => p.bugId === report.bugs[0]?.id)).toBe(true)
    expect(report.bugs.some((b) => b.selector === '.too-wide')).toBe(true)
    expect(report.explorers.some((step) => step.action === 'fill')).toBe(true)
    expect(report.explorers.some((step) => step.action === 'click')).toBe(true)
    expect(foreign).toBe(0)
    expect(coverage(report)).toMatchObject({ scorable: false, changes: 0 })
    const link = report.bugs.find((b) => b.screenshot)?.screenshot
    expect(link).toBeTruthy()
    const image = await app.inject(link!)
    expect(image.headers['content-type']).toContain('image/jpeg')
    expect(image.rawPayload.subarray(0, 2).toString('hex')).toBe('ffd8')
    expect((await app.inject(link!.replace(id, 'wrong'))).statusCode).toBe(404)
  } finally {
    await app.close()
  }
}, 35000)
it('separates a proxy outage from website and API defects in live reports', async () => {
  vi.spyOn(Transport.prototype, 'fetch').mockRejectedValue(new ProxyFailure())
  const app = buildApp()
  try {
    const preview = await app.inject({
      url: '/api/preview',
      method: 'POST',
      payload: { url: origin, authorized: false },
    })
    expect(preview.statusCode).toBe(502)
    expect(preview.json()).toEqual({ error: 'proxyFailed' })
    for (const mode of ['url', 'api'] as const) {
      const payload = input()
      payload.config.mode = mode
      payload.config.profile.cohortSize = 1
      if (mode === 'api') payload.spec = 'GET /status'
      const response = await app.inject({ url: '/api/missions', method: 'POST', payload })
      expect(response.statusCode).toBe(202)
      const route = '/api/missions/' + response.json<ReportSnapshot>().id
      await app.inject(route + '/stream')
      const report = ReportSnapshotSchema.parse((await app.inject(route)).json())
      expect(report.stage).toBe('failed')
      expect(report.notices).toContain('proxyFailed')
      expect(report.bugs).toEqual([])
      expect(report.metrics).toEqual([])
      expect(report.experience).toBeUndefined()
      expect(report.explorers.some((step) => step.status !== undefined)).toBe(false)
    }
  } finally {
    await app.close()
  }
}, 15000)

it('reports an unavailable browser and closes Chromium during cancellation', async () => {
  const { job, client, abort } = await jobOf()
  await playwrightExplorer(job, client, async () => {
    throw Error('unavailable')
  })
  expect(job.report().notices).toContain('browserMissing')
  const browser = await launchBrowser()
  try {
    const run = playwrightExplorer(job, client, async () => browser)
    setTimeout(() => abort.abort(), 175)
    await expect(run).rejects.toThrow()
    expect(browser.isConnected()).toBe(false)
    expect(client.busy).toBe(0)
  } finally {
    await browser.close()
  }
}, 15000)
it('keeps measured latency separate from the modeled connection and bounds totals', () => {
  const metrics = summarize([{ ms: 125, modeled: 270, failed: false, bytes: 1024 }], 1, 1000)
  expect(metrics).toMatchObject({ qps: 1, p95Ms: 125, modeledP95Ms: 270, bandwidthUtilizationPct: 100 })
  expect(summarize([], 1, 1000).breaking).toBe(false)
})
it('selects provider request and response shapes without transmitting test data', () => {
  for (const provider of ['openai', 'gemini', 'anthropic', 'ollama'] as const) {
    const req = providerRequest({ provider, key: 'test-only' }, 'timing')!
    expect(req.url).not.toContain('test-only')
    expect(req.body).not.toContain('test-only')
    const response = {
      choices: [{ message: { content: 'ok' } }],
      candidates: [{ content: { parts: [{ text: 'ok' }] } }],
      content: [{ text: 'ok' }],
      message: { content: 'ok' },
    }
    expect(extractReply(provider, response)).toBe('ok')
  }
})
it('opens nested ZIP assets entirely in memory, captures a local defect and skips HTTP load', async () => {
  const { ZipFile } = await import('yazl')
  const zip = new ZipFile()
  const chunks: Buffer[] = []
  zip.outputStream.on('data', (part: Buffer) => chunks.push(part))
  const complete = once(zip.outputStream, 'end')
  zip.addBuffer(
    Buffer.from('<html><body><script src="./site.js"></script><h1>Notes</h1></body></html>'),
    'site/index.html',
  )
  zip.addBuffer(Buffer.from("console.error('bundle-script')"), 'site/site.js')
  zip.end()
  await complete
  const data = input()
  data.config.mode = 'static'
  data.files = [{ name: 'site.zip', base64: Buffer.concat(chunks).toString('base64') }]
  const { job, client } = await jobOf(data)
  expect(job.validated.assets?.entry).toBe('/site/index.html')
  expect(client.allows(new URL(origin))).toBe(false)
  job.emit({ type: 'stage_change', stage: 'aligning_crowd' })
  await realRunner({ loadSeconds: 1 })(job)
  expect(job.report().bugs.some((b) => b.detail === 'bundle-script')).toBe(true)
  expect(job.report().notices).toContain('loadSkipped')
  expect(job.report().metrics).toHaveLength(0)
}, 30000)
it('checks a screenshot without an external server and keeps the measured visual signal', async () => {
  const data = input()
  data.config.mode = 'static'
  data.files = [
    {
      name: 'white.png',
      base64:
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4////fwAJ+wP9KobjigAAAABJRU5ErkJggg==',
    },
  ]
  const { job, client } = await jobOf(data)
  job.alignment.representativeSquad = job.alignment.representativeSquad.slice(0, 1)
  await playwrightExplorer(job, client)
  expect(job.report().explorers.at(-1)?.ux?.contrast).toBe(1)
}, 15000)
it('requires explicit local consent for a single sample POST and never repeats POST as load', async () => {
  const data = input()
  data.config.mode = 'api'
  data.spec = 'POST /err {"title":"test"}'
  data.config.readOnly = true
  await expect(validateSubmission(data)).rejects.toThrow('postOptIn')
  data.config.readOnly = false
  const { job } = await jobOf(data)
  job.emit({ type: 'stage_change', stage: 'aligning_crowd' })
  await realRunner({ loadSeconds: 1 })(job)
  expect(job.report().bugs[0]?.status).toBe(500)
  expect(job.report().metrics).toHaveLength(0)
  expect(job.report().explorers).toHaveLength(1)
})

it('requests one optional model draft using only safe signals and falls back locally on failure', async () => {
  const data = input()
  const { job } = await jobOf(data)
  job.emit({
    type: 'bug_detected',
    bug: {
      id: 'QA-01',
      citizenId: 'HM-00001',
      kind: 'javascript',
      detail: 'TypeError: null at local-private.js:17',
      steps: ['private-step'],
      url: origin + '/restricted',
    },
  })
  const api = vi.fn<(url: string, request: RequestInit) => Promise<Response>>(async () =>
    Response.json({ choices: [{ message: { content: '// draft: trial-credential' } }] }),
  )
  vi.stubGlobal('fetch', api)
  try {
    await fixAdvisor(job)
    expect(api).not.toHaveBeenCalled()
    data.advisor = { provider: 'openai', key: 'trial-credential' }
    await fixAdvisor(job)
    expect(api).toHaveBeenCalledTimes(1)
    expect(String(api.mock.calls[0]?.[1].body)).not.toMatch(
      /trial-credential|private-step|restricted|local-private|127\.0\.0\.1/,
    )
    expect(job.report().suggestion?.code).toContain('[redacted]')
    api.mockRejectedValueOnce(new Error('connection'))
    await fixAdvisor(job)
    expect(job.report().suggestion).toBeUndefined()
    expect(job.report().plans?.length).toBe(1)
    expect(job.report().notices).toContain('advisorFallback')
  } finally {
    vi.unstubAllGlobals()
  }
})

it('never starts a load worker for a public target', async () => {
  const { job, client } = await jobOf()
  const target = job.validated.target!
  target.local = false
  const before = client.remaining
  await loadSwarm(job, client, 1)
  expect(client.remaining).toBe(before)
  expect(job.report().notices).toContain('publicReadOnly')
  expect(job.report().metrics).toHaveLength(0)
})

it('measures a local disclosure change, skips hidden controls and separates the forecast from real browser observations', async () => {
  const data = input()
  data.config.mode = 'local'
  data.config.target = origin + '/controls'
  data.config.profile = { ...data.config.profile, squadSize: 2, cohortSize: 3 }
  const app = buildApp(undefined, { runner: realRunner({ loadSeconds: 2 }) })
  try {
    const created = await app.inject({ url: '/api/missions', method: 'POST', payload: data })
    expect(created.statusCode).toBe(202)
    const id = created.json<ReportSnapshot>().id
    await app.inject('/api/missions/' + id + '/stream')
    const response = await app.inject('/api/missions/' + id)
    const report = ReportSnapshotSchema.parse(response.json())
    expect(report.stage).toBe('completed')
    expect(report.bugs).toEqual([])
    expect(coverage(report)).toMatchObject({
      scorable: true,
      completed: 2,
      changes: 2,
      clicks: 2,
      uxChecks: { changed: 2, clear: 2 },
    })
    const result = simulate(report, report.plans!, new Set())
    delete report.experience
    expect(simulate(report, report.plans!, new Set())).toMatchObject({
      readiness: result.readiness,
      status: result.status,
    })
  } finally {
    await app.close()
  }
}, 30000)
