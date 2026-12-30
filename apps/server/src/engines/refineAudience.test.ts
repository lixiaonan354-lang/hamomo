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
import { targetGuard } from '../security/targetGuard'
import { Transport } from '../security/transport'
import type { Job } from '../orchestrator/service'

async function fixture(adaptive: boolean) {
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
      squadSize: 2,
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
