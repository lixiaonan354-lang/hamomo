import { it, expect, vi } from 'vitest'
import {
  advance,
  alignTest,
  makeReport,
  scenarioConfig,
  ReportSnapshotSchema,
  type GrayTestConfig,
} from '@hamomo/shared'
import { playwrightExplorer } from './playwrightExplorer'
import { Rejected, targetGuard } from '../security/targetGuard'
import { Transport } from '../security/transport'
import type { Job } from '../orchestrator/service'

async function fixture(adaptive: boolean, squadSize = 2) {
  const target = await targetGuard('https://example.org/', true, async () => ['93.184.216.34'])
  const transport = new Transport({ target })
  // Exercise the normal route handler and real renderer entirely in process.
  const fetch = vi.spyOn(transport, 'fetch').mockResolvedValue({
    status: 200,
    ms: 20,
    headers: { 'content-type': 'text/html; charset=utf-8' },
    body: Buffer.from(`<!doctype html><main><h1 id="name"></h1>
      <div data-private><h1>Checkout cart online shop store</h1></div>
      <script>document.querySelector('#name').innerText='大学课程 PrivateProse'</script>
      <nav><a>学生选课</a><a>教师</a></nav></main>`),
  })
  const base = scenarioConfig('campus')
  const config: GrayTestConfig = {
    ...base,
    scenario: undefined,
    target: target.url.href,
    duration: 'rapid',
    authorized: true,
    profile: {
      ...base.profile,
      category: 'general',
      adaptive,
      devices: ['ios'],
      minAge: 25,
      squadSize,
    },
  }
  let report = makeReport(config, 'fake')
  const job: Job = {
    input: { config },
    validated: { target },
    alignment: alignTest(config),
    signal: new AbortController().signal,
    report: () => report,
    artifact: () => undefined,
    emit: (event) => {
      report = advance(report, event)
    },
  }
  return { job, fetch, transport }
}

it.each([true, false])(
  'uses a rendered title only with automatic targeting (%s)',
  async (adaptive) => {
    const { job, fetch, transport } = await fixture(adaptive)
    const pilot = job.alignment.representativeSquad[0]!
    await playwrightExplorer(job, transport)
    const report = ReportSnapshotSchema.parse(job.report())
    const squad = job.alignment.representativeSquad
    expect(squad[0]).toBe(pilot)
    expect(report.pilotId).toBe(adaptive ? pilot.id : undefined)
    expect(report.config.profile).toMatchObject({
      category: adaptive ? 'education' : 'general',
      devices: ['ios'],
      minAge: 25,
      squadSize: 2,
    })
    if (adaptive)
      expect(report.config.profile.roles).toEqual(expect.arrayContaining(['student', 'teacher']))
    expect(job.alignment.societyCohort.map((p) => p.id)).toEqual(
      alignTest(report.config).societyCohort.map((p) => p.id),
    )
    expect(report.explorers.filter((s) => s.action === 'audit').map((s) => s.citizenId)).toEqual(
      squad.map((p) => p.id),
    )
    expect(new Set(squad.map((p) => p.id)).size).toBe(2)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(JSON.stringify(report)).not.toContain('PrivateProse')
  },
  20000,
)

it('includes delayed visuals and omits browser policy blocks from site defects', async () => {
  const { job, transport, fetch } = await fixture(true, 1)
  const rendered = vi.fn(() => '/api/missions/a/artifacts/b')
  job.artifact = rendered
  fetch.mockImplementation(async (url) => {
    if (url.pathname === '/blocked.png') throw new Rejected('requestLimit')
    if (url.pathname === '/cover.svg') {
      await new Promise<void>((resolve) => setTimeout(resolve, 650))
      return {
        status: 200,
        ms: 650,
        headers: { 'content-type': 'image/svg+xml' },
        body: Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="8"/></svg>',
        ),
      }
    }
    return {
      status: 200,
      ms: 20,
      headers: { 'content-type': 'text/html; charset=utf-8' },
      body: Buffer.from(`<!doctype html><h1>Welcome</h1>
        <img src="https://other.example/banner.png" alt="">
        <img src="/blocked.png" alt="">
        <script>
        window.addEventListener('load', () => setTimeout(() => {
          const cover = document.createElement('img')
          cover.alt = ''
          cover.onload = () => document.querySelector('h1').textContent='校园大学课表课程'
          cover.src='/cover.svg'
          document.body.appendChild(cover)
        }, 40))
        </script>`),
    }
  })
  await playwrightExplorer(job, transport)
  const result = ReportSnapshotSchema.parse(job.report())
  expect(result.config.profile.category).toBe('education')
  expect(result.bugs).toEqual([])
  expect(result.notices).toContain('assetsRestricted')
  expect(result.explorers.find((e) => e.action === 'inspect')).toMatchObject({
    visualLimit: 'assetsRestricted',
    screenshot: '/api/missions/a/artifacts/b',
  })
  expect(rendered).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls.map(([url]) => url.pathname).sort()).toEqual([
    '/',
    '/blocked.png',
    '/cover.svg',
  ])
}, 20000)
