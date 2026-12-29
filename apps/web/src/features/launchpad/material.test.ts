import { expect, it } from 'vitest'
import { zipSync, strToU8 } from 'fflate'
import { inspectArchive, inspectMaterial } from './material'

const index = strToU8(
  '<html><title>教师和学生的校园课堂</title><script>checkout</script><p>时间</p></html>',
)
it('only tokenizes the entry page without evaluating external or embedded assets', () => {
  const result = inspectArchive(
    zipSync({
      'site/index.html': index,
      'site/app.js': strToU8('checkout shop'),
      'demo.html': strToU8('<title>marketplace</title>'),
    }),
  )
  expect(result.primary).toContain('校园')
  expect(JSON.stringify(result)).not.toMatch(/marketplace|checkout|shop/)
  for (const bytes of [
    zipSync({ '../index.html': index }),
    zipSync({ 'page.html': index }),
    zipSync({ 'index.html': index, 'other.exe': index }),
    zipSync({ 'index.html': strToU8('not markup') }),
    zipSync({ 'index.html': index, 'oversized.js': new Uint8Array(8 * 1024 * 1024 + 1) }),
    zipSync(
      Object.fromEntries([
        ['index.html', index],
        ...Array.from({ length: 100 }, (_, i) => [i + '.css', strToU8('')]),
      ]),
    ),
    Uint8Array.of(0, 1, 2, 3),
  ])
    expect(() => inspectArchive(bytes)).toThrow()
})
it('inspects titles, paths and summaries only, never samples, servers, references or keys', async () => {
  const spec = {
    openapi: '3.0.1',
    info: { title: 'University' },
    servers: [{ url: 'https://marketplace.invalid' }],
    paths: {
      '/courses': {
        get: { summary: 'Lesson list', description: 'shop', parameters: [{ example: 'forum' }] },
      },
    },
    components: { secrets: { token: 'checkout' } },
  }
  const data = await inspectMaterial({ kind: 'api', text: JSON.stringify(spec) })
  expect(data.endpoints).toBe(1)
  expect(data.primary).toEqual(expect.arrayContaining(['university', 'lesson']))
  expect(data.body).toContain('courses')
  expect(JSON.stringify(data)).not.toMatch(/marketplace|shop|checkout|forum/)
  expect(
    (await inspectMaterial({ kind: 'api', text: 'POST /cart {"product":"campus"}' })).body,
  ).toEqual(['cart'])
  await expect(inspectMaterial({ kind: 'api', text: 'not an api' })).rejects.toThrow()
})
