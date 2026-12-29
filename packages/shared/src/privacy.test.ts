import { expect, it } from 'vitest'
import { redact } from './privacy'
import { scenarioConfig, SubmissionSchema } from './missions/contracts'
it('does not rescan redaction markers or expand them without bound', () => {
  expect(redact('abc1234 abc', ['abc', 'abc1234', 'e', 'a'])).toBe('[redacted] [redacted]')
  expect(redact('e'.repeat(90000), ['e', 'r', 'd', 'c', 't'])).toHaveLength(50000)
  expect(redact('raw%20data and raw data', ['raw data'])).toBe('[redacted] and [redacted]')
})
it('validates header count, total length and case-insensitive uniqueness', () => {
  const accept = (headers: Record<string, string>) =>
    SubmissionSchema.safeParse({ config: scenarioConfig('campus'), headers }).success
  const many = (n: number, size: number) =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => ['x-test-demo-' + i, 'a'.repeat(size)]))
  expect(accept(many(16, 50))).toBe(true)
  expect(accept(many(17, 50))).toBe(false)
  expect(accept(many(10, 2000))).toBe(false)
  expect(accept({ 'Accept-Language': 'en', 'accept-language': 'fr' })).toBe(false)
})
