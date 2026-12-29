import type { BugFinding, GrayTestConfig, LoadMetrics, Stage, SocietyPost } from '../domain'
import { align } from '../personas/aligner'
import { experience } from '../society/scores'
import { community } from '../society/feed'
import { pause, advance, makeReport, type Emit } from './contracts'

function sample(tick: number, shop: boolean, config: GrayTestConfig): LoadMetrics {
  const spike = tick >= 10 && tick <= 15
  const pressure = spike ? 1 : tick < 10 ? tick / 14 : 0.55
  const p95Ms = Math.round(190 + pressure ** 2 * (shop ? 3630 : 2980) + Math.cos(tick) * 120)
  const throughputKBps = Math.round((130 + pressure * 985) * (shop ? 0.85 : 1))
  const errorRate = spike ? (shop ? 0.09 : 0.053) : 0.002 * (tick % 4)
  const requests = Math.round(150 + pressure * 460 + 42 * Math.sin(tick * 2))
  return {
    second: tick,
    requests,
    failed: Math.round(requests * errorRate),
    phase: spike ? 'spike' : tick < 5 ? 'warmup' : 'steady',
    activeVUs: Math.round(pressure * config.virtualUsers),
    qps: requests,
    p95Ms,
    p50Ms: Math.round(p95Ms * 0.43),
    p99Ms: Math.round(p95Ms * 1.27),
    errorRate,
    throughputKBps,
    bandwidthUtilizationPct: Math.round(throughputKBps / 12.5),
    breaking: p95Ms > 3000 || errorRate > 0.05,
  }
}
function simulatedBugs(
  url: string,
  shop: boolean,
): Array<Pick<BugFinding, 'kind' | 'detail' | 'selector' | 'url' | 'status'>> {
  const path = shop ? '/api/checkout' : '/api/lessons'
  return [
    {
      kind: 'overflow',
      selector: shop ? '.cart-summary' : '.lesson-grid',
      detail: 'scrollWidth 476px > clientWidth 390px',
      url,
    },
    { kind: 'http', detail: 'GET ' + path + ' → 500', status: 500, url: new URL(path, url).href },
    {
      kind: 'javascript',
      detail: shop
        ? "TypeError: Cannot read properties of null (reading 'total') at checkout.js:42"
        : "TypeError: Cannot read properties of null (reading 'title') at study.js:28",
      url,
    },
    {
      kind: 'accessibility',
      detail: 'aria-label = ""',
      selector: shop ? 'button.apply-code' : 'button.save-note',
      url,
    },
  ]
}
export async function runDemo(
  config: GrayTestConfig,
  output: Emit,
  signal: AbortSignal,
  duration = 15000,
) {
  let snapshot = makeReport(config, 'sandbox')
  const emit: Emit = (event) => {
    snapshot = advance(snapshot, event)
    output(event)
  }
  let posts: SocietyPost[] = []
  const ms = duration / 100
  const shift = (stage: Stage) => emit({ type: 'stage_change', stage })
  const shop =
    config.scenario === 'checkout' || (!config.scenario && config.profile.category === 'shop')
  const demoUrl = shop ? 'https://indie.example/checkout' : 'https://campus.example/study'
  const bugs = simulatedBugs(demoUrl, shop)
  shift('aligning_crowd')
  const { representativeSquad: squad, societyCohort } = align(config.profile)
  const started = Date.now()
  for (let i = 1; i <= 100; i++) {
    await pause(Math.max(0, i * ms - (Date.now() - started)), signal)
    if (i === 14) shift('exploring_ui')
    if (i >= 14 && i < 44 && (i - 14) % 3 === 0) {
      const n = (i - 14) / 3
      const person = squad[n % squad.length]!
      const at = i * 150
      const action = (['navigate', 'inspect', 'scroll', 'click', 'wait'] as const)[n % 5]!
      emit({
        type: 'explorer_step',
        step: {
          citizenId: person.id,
          action,
          at,
          timing: {
            ttfb: 105 + n * 10,
            dom: 540 + n * 60,
            lcp: 1260 + n * 210,
            bytes: 547200 + n * 52520,
            load: 1730 + n * 190,
          },
          ux: { contrast: n % 2, unlabelled: 1, density: 165 + n, clicks: 3 },
        },
      })
      const item = bugs[n - 1]
      if (item)
        emit({
          type: 'bug_detected',
          bug: {
            ...item,
            id: 'QA-0' + n,
            citizenId: person.id,
            steps: ['NAV ' + demoUrl, action.toUpperCase() + ' @' + at + 'ms'],
          },
        })
    }
    if (i === 44) shift('load_testing')
    if (i >= 44 && i < 78) {
      const tick = Math.floor(((i - 44) * 20) / 34) + 1
      if (tick > snapshot.metrics.length)
        emit({ type: 'load_tick', metrics: sample(tick, shop, config) })
    }
    if (i === 78) {
      shift('simulating_society')
      emit({ type: 'experience', experience: experience(snapshot, societyCohort) })
      posts = community(snapshot, societyCohort)
    }
    if (i >= 78 && i < 94) {
      for (const post of posts.slice(
        Math.floor(((i - 78) * posts.length) / 16),
        Math.floor(((i - 77) * posts.length) / 16),
      ))
        emit({ type: 'society_post', post })
    }
    if (i === 94) {
      shift('generating_fixes')
      const { generatePlans } = await import('../simulator/advisor')
      signal.throwIfAborted()
      emit({ type: 'fix_plans', plans: generatePlans(snapshot) })
    }
    if (i % 2 === 0) emit({ type: 'progress', value: i })
  }
  emit({ type: 'completed' })
}
