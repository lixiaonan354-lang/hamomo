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
