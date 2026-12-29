import { expect, it } from 'vitest'
import { fileKeywords, keywords, locationKeywords, recommend } from './analysis'
import { pageKeywords } from './html'

it.each([
  ['大学校园的选课平台，教师和学生在手机上查课表', 'education'],
  ['Online checkout and shopping cart', 'shop'],
  ['プロジェクト管理 SaaS ダッシュボード', 'saas'],
  ['コミュニティの掲示板とコメント', 'community'],
  ['生成式 AI 对话，大模型智能助手', 'ai'],
  ['AI Assistant for developers', 'ai'],
  ['AI助手工具箱', 'ai'],
  ['My portfolio and photography showreel', 'portfolio'],
] as const)('detects %s using evidence, without a rating', (text, type) => {
  const x = recommend([], text)
  expect(x.category).toBe(type)
  expect(x.evidence.length).toBeGreaterThan(0)
  expect(x).not.toHaveProperty('score')
})
it('uses page headings, avoids scripts and hidden text, and emits only known tokens', () => {
  const page = pageKeywords(
    `<!doctype html><title>Campus · 大学智慧校园</title><meta name="description" content="课表"><script>const saved='shop marketplace cart checkout'</script><style>shop{}</style><div hidden>store</div><textarea>cart</textarea><h1>学生门户</h1><p>教师服务 anon-85486</p>`,
  )
  const result = recommend(page.body, '', page.primary)
  expect(result.category).toBe('education')
  expect(result.roles).toEqual(expect.arrayContaining(['student', 'teacher']))
  expect(JSON.stringify(page)).not.toMatch(/shop|checkout|cart|85486|store/)
})
it('does not guess from hosting, credentials, payloads or a single weak word', () => {
  expect(locationKeywords('https://customer:secret@shop.test/cart')).toEqual([])
  expect(locationKeywords('https://neutral.test/?token=shop&campus=1#checkout')).toEqual([])
  expect(recommend(keywords('team')).category).toBeUndefined()
  expect(recommend(keywords('AI')).category).toBeUndefined()
  expect(recommend(keywords('shop campus')).category).toBeUndefined()
  expect(recommend(fileKeywords('D:/privateName/campus-plan.png')).category).toBe('education')
  expect(fileKeywords('https://demo.test/office?previous=cart')).toEqual([])
  expect(recommend(locationKeywords('https://demo.test/shopping-cart')).category).toBe('shop')
})
it('prioritizes stated audience, not age stereotypes', () => {
  expect(recommend([], '大学生用安卓查看课表')).toMatchObject({
    roles: ['student'],
    devices: ['android'],
    minAge: 18,
    maxAge: 85,
  })
  expect(recommend(keywords('student campus'), '教师 25–45 岁，iPad')).toMatchObject({
    roles: ['teacher'],
    devices: ['ipad'],
    minAge: 25,
    maxAge: 45,
  })
  expect(recommend([], 'students 12-17')).toMatchObject({ minAge: 18, maxAge: 85 })
})
