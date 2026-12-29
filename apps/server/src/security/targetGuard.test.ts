import { expect, it } from 'vitest'
import { scenarioConfig, SubmissionSchema } from '@hamomo/shared'
import { targetGuard, validateSubmission, validSource } from './targetGuard'
import { readUploads } from './uploads'
it('blocks reserved addresses, unusual numeric encodings, mixed DNS answers and internal names', async () => {
  for (const url of [
    'http://169.254.169.254',
    'http://168.63.129.16',
    'http://0xa9fea9fe',
    'http://[::ffff:169.254.169.254]',
    'http://[fd00::1]',
    'http://10.0.0.1',
    'http://0',
    'file:///x',
    'https://metadata.google.internal',
    'http://127.0.0.2',
    'http://localhost:4100',
    'https://u:p@example.org',
  ]) {
    await expect(targetGuard(url, true)).rejects.toThrow()
  }
  await expect(
    targetGuard('https://test.example', true, async () => ['93.184.216.34', '127.0.0.1']),
  ).rejects.toThrow('blockedTarget')
  await expect(targetGuard('https://test.example', false)).rejects.toThrow('authorization')
  const remote = await targetGuard('https://test.example', true, async () => ['93.184.216.34'])
  expect(remote).toMatchObject({
    workers: 1,
    requestsPerSecond: 1,
    requestBudget: 45,
    address: '93.184.216.34',
  })
  for (const host of ['localhost', '127.0.0.1', '[::1]'])
    expect((await targetGuard('http://' + host + ':3099', false)).local).toBe(true)
})
it('validates source previews, rejects public credentials and keeps model keys transient', async () => {
  expect(validSource('https://github.com/example/website')).toBe(true)
  expect(validSource('/user/local project')).toBe(true)
  expect(validSource('./app/../secrets')).toBe(false)
  expect(validSource('./app; echo bad')).toBe(false)
  const base = {
    ...scenarioConfig('campus'),
    scenario: undefined,
    authorized: true,
    duration: 'rapid' as const,
  }
  await expect(
    validateSubmission({ config: base, headers: { Authorization: 'test' } }, async () => [
      '93.184.216.34',
    ]),
  ).rejects.toThrow('publicLimits')
  expect(SubmissionSchema.safeParse({ config: base, headers: { host: 'example.org' } }).success).toBe(
    false,
  )
  expect(
    SubmissionSchema.safeParse({ config: base, headers: { Authorization: 'a\r\nb' } }).success,
  ).toBe(false)
  await expect(
    validateSubmission({
      config: base,
      advisor: { provider: 'ollama', endpoint: 'https://example.org' },
    }),
  ).rejects.toThrow('ollamaOnly')
})
it('requires known uploads with a matching signature and a safe name', async () => {
  const base64 = Buffer.from('<html><h1>Example</h1></html>').toString('base64')
  expect((await readUploads([{ name: 'demo.html', base64 }])).entry).toBe('/index.html')
  for (const name of ['../page.html', 'x.png', 'x.zip', 'unsafe.exe'])
    await expect(readUploads([{ name, base64 }])).rejects.toThrow()
})
it('serves HTML through the memory transport without access to network resources', async () => {
  const { Transport } = await import('./transport')
  const assets = await readUploads([
    { name: 'study.html', base64: Buffer.from('<main>Study room</main>').toString('base64') },
  ])
  const transport = new Transport({ assets })
  const signal = new AbortController().signal
  expect((await transport.fetch(transport.url, { signal })).body.toString()).toContain('Study room')
  await expect(transport.fetch(new URL('http://127.0.0.1:4100'), { signal })).rejects.toThrow(
    'blockedTarget',
  )
})
