// @vitest-environment jsdom
import { beforeAll, expect, it } from 'vitest'
import { advance, locales, makeReport, runDemo, scenarioConfig } from '@hamomo/shared'
import { createReport, markdown, patchPrompt, reportSections } from './exporter'
import { copyFor } from './language'
let s = makeReport(scenarioConfig('checkout'), 'demo', 1767225600000)
beforeAll(async () => {
  await runDemo(s.config, (e) => (s = advance(s, e)), new AbortController().signal, 5)
})
it('matches localized report headings, labels and projected statuses', () => {
  const snapshot = locales.map((locale) => {
    const report = createReport({
      s,
      locale,
      mode: 'standard',
      selected: new Set([s.plans![0]!.id]),
      plans: s.plans!,
    })
    return [
      markdown(report).split('\n')[0],
      reportSections(report)
        .map((x) => x.title)
        .join(' · '),
      report.verdict.projection.label,
      report.fixes[0]?.title,
    ]
  })
  expect(snapshot).toMatchInlineSnapshot(`
   [
     [
       "# Hamomo · Gray-test report",
       "Launch readiness · Projection · Load & bandwidth · Tested audience · Experience radar",
       "Not ready",
       "Guard missing data before render",
     ],
     [
       "# Hamomo · 灰度测试报告",
       "发布准备度 · 模拟后 · 负载与带宽 · 测试人群画像 · 体验雷达",
       "暂缓发布",
       "渲染前处理空值",
     ],
     [
       "# Hamomo · グレーテスト報告書",
       "リリース準備度 · 予測 · 負荷と帯域幅 · 対象者の内訳 · 体験レーダー",
       "公開見送り",
       "表示前に欠損データを確認",
     ],
   ]
 `)
})
it.each(locales)('builds Markdown, JSON, print and prompts with no raw credentials in %s', (locale) => {
  const source = structuredClone(s)
  const bug = source.bugs[2]!
  bug.url = 'https://localhost/reset/test-only-private?q=test-only-query'
  bug.detail =
    'TypeError: invalid\nAuthorization: Bearer test-only-bearer\nx-api-key: test-only-api\n```\n<script>document.title=""</script>'
  bug.screenshot = '/api/test-only-image'
  bug.steps.push(
    'Cookie: session=test-only-cookie',
    'GET /test?private=test-only-relative',
    'x-test-header: test-only-value',
  )
  source.posts[0]!.message[locale] += ' password="test-only-secret"'
  source.config.target = 'https://localhost/test?private=test-only-target'
  source.suggestion = { planId: 'fix-QA-01', code: 'test-only-suggestion' }
  const t = copyFor(locale)
  const report = createReport({
    s: source,
    locale,
    mode: 'relaxed',
    selected: new Set(),
    plans: s.plans!,
  })
  for (const output of [
    JSON.stringify(report),
    markdown(report),
    JSON.stringify(reportSections(report)),
    patchPrompt(report),
  ]) {
    expect(output).not.toContain('test-only-')
  }
  expect(markdown(report)).toContain('````text')
  expect(markdown(report)).toContain(t('cohortQuotes'))
  expect(markdown(report)).toContain(t('peakP95'))
  expect(markdown(report)).toContain('record?.total ?? fallback')
  expect(markdown(report)).toContain('gzip on;')
  expect(markdown(report)).toContain('```nginx')
  expect(patchPrompt(report)).toContain(t('assistantTask'))
  expect(patchPrompt(report).length).toBeLessThan(5200)
  expect(report.audience.count).toBe(10000)
  expect(report.findings).toHaveLength(source.bugs.length)
  expect(report.load.ticks).toBe(20)
  expect(report.fixes.every((x) => x.check && x.code)).toBe(true)
})

it.each(locales)('separates read-only observations from synthetic predictions in %s', (locale) => {
  const source = structuredClone(s)
  source.config = {
    ...source.config,
    scenario: undefined,
    mode: 'url',
    duration: 'rapid',
    readOnly: true,
  }
  source.metrics = []
  source.peak = makeReport(source.config, 'empty').peak
  source.bugs = []
  source.explorers = [
    { action: 'navigate', at: 0, citizenId: 'HM-00001', detail: 'private-observation' },
    { action: 'scroll', at: 200, citizenId: 'HM-00001' },
    {
      action: 'audit',
      at: 300,
      citizenId: 'HM-00001',
      visualLimit: 'assetsPending',
      screenshot: '/api/missions/abc/artifacts/0123',
      timing: { ttfb: 10, load: 241, lcp: 220, dom: 190, bytes: 12000 },
    },
    { action: 'navigate', at: 0, citizenId: 'HM-00002' },
    { action: 'audit', at: 400, citizenId: 'HM-00002', status: 503, visualLimit: 'assetsRestricted' },
  ]
  const r = createReport({
    s: source,
    plans: s.plans!,
    selected: new Set([s.plans![0]!.id]),
    mode: 'relaxed',
    locale,
  })
  expect(r.verdict.baseline).toMatchObject({
    status: 'insufficient',
    readiness: null,
    engineering: null,
    crowd: null,
  })
  expect(r.verdict.projection.applied).toBe(0)
  expect(r.verdict.coverage).toMatchObject({
    completed: 1,
    attempts: 2,
    steps: 5,
    clicks: 0,
    hasTraffic: false,
  })
  expect(r.browserRuns).toHaveLength(2)
  expect(r.browserRuns[0]).toMatchObject({ loadMs: 241, clicks: 0, scrolls: 1 })
  expect(r.browserRuns[0]?.status).toBeUndefined()
  expect(r.audience.scores).toBeUndefined()
  expect(r.audience.funnel).toBeUndefined()
  expect(r.quotes).toHaveLength(0)
  expect(r.fixes).toHaveLength(0)
  const text = markdown(r)
  const t = copyFor(locale)
  for (const value of [
    t('noScore'),
    t('browserLog'),
    t('assetsPending'),
    t('assetsRestricted'),
    t('noLoadRun'),
    t('forecastAudience'),
    '241 ms',
    'HTTP 503',
  ])
    expect(text).toContain(value)
  for (const value of [
    'HTTP 200',
    '100%',
    t('squadPass'),
    t('expRadar'),
    t('cohortQuotes'),
    t('roadmap'),
    '/100',
  ])
    expect(text).not.toContain(value)
  expect(JSON.stringify(r)).not.toContain('private-observation')
  expect(JSON.stringify(r)).not.toContain('/artifacts/')
})
