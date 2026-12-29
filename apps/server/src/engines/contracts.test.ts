import { it, expect } from 'vitest'
import { z } from 'zod'

// In-process regression cases for a deliberately faulty, disposable API fixture.
// No generated invalid input is ever sent to a submitted endpoint.
const lesson = z.strictObject({ title: z.string().min(1).max(100) })
function localExample(body: string, authorized: boolean, validated: boolean) {
  if (!authorized) return 401
  try {
    const data: unknown = JSON.parse(body)
    if (validated) return lesson.safeParse(data).success ? 201 : 400
    if (!lesson.safeParse(data).success) return 500
    return 201
  } catch {
    return validated ? 400 : 500
  }
}
it('compares the isolated fixture before and after validation at API boundaries', () => {
  for (const doc of ['{}', '{"title":8}', JSON.stringify({ title: 'x'.repeat(101) }), '{']) {
    expect(localExample(doc, true, false)).toBe(500)
    expect(localExample(doc, true, true)).toBe(400)
  }
  expect(localExample('{}', false, true)).toBe(401)
  expect(localExample('{"title":"Intro"}', true, true)).toBe(201)
})
