import { z } from 'zod'
import { endpointSchema, type Endpoint } from './contracts'

function object(data: unknown): Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : {}
}
function validate(endpoint: Endpoint) {
  if (
    /[\\?#]/.test(endpoint.path) ||
    /\p{Cc}/u.test(endpoint.path) ||
    /(^|\/)\.\.(\/|$)/.test(endpoint.path)
  )
    throw Error('invalidSpec')
  if (endpoint.sample) JSON.parse(endpoint.sample)
  return endpoint
}
// Never follow server URLs, external references or embedded credentials in a submitted spec.
export async function parseSpec(input: string, onLabel?: (label: string) => void): Promise<Endpoint[]> {
  const text = input.trim()
  if (!text || text.length > 256000) throw Error('invalidSpec')
  if (/^(GET|HEAD|POST)\s+\//i.test(text)) {
    return z
      .array(z.string())
      .min(1)
      .max(30)
      .parse(text.split(/\r?\n/).filter((line) => line.trim()))
      .map((line) => {
        const [method, path, ...rest] = line.trim().split(/\s+/)
        return validate(
          endpointSchema.parse({
            method: method?.toUpperCase(),
            path,
            sample: rest.join(' ') || undefined,
          }),
        )
      })
  }
  const doc: unknown =
    text.startsWith('{') || text.startsWith('[')
      ? JSON.parse(text)
      : (await import('yaml')).parse(text, {
          maxAliasCount: 0,
          uniqueKeys: true,
          schema: 'core',
          logLevel: 'error',
        })
  if (Array.isArray(doc)) return z.array(endpointSchema).min(1).max(30).parse(doc).map(validate)
  const schema = object(doc)
  if (!schema.openapi && !schema.swagger) throw Error('invalidSpec')
  const title = object(schema.info).title
  if (typeof title === 'string') onLabel?.(title.slice(0, 256))
  const endpoints: Endpoint[] = []
  for (const [rawPath, operations] of Object.entries(object(schema.paths))) {
    for (const [verb, operation] of Object.entries(object(operations))) {
      const method = verb.toUpperCase()
      if (method !== 'GET' && method !== 'HEAD' && method !== 'POST') continue
      const op = object(operation)
      if (typeof op.summary === 'string') onLabel?.(op.summary.slice(0, 256))
      const json = object(object(object(op.requestBody).content)['application/json'])
      const body = object(json.schema)
      const example = json.example ?? body.example
      const path = rawPath.replace(/\{[^}]+\}/g, '1')
      endpoints.push(
        validate(
          endpointSchema.parse({
            method,
            path,
            required: body.required,
            sample: example !== undefined ? JSON.stringify(example) : undefined,
          }),
        ),
      )
      if (endpoints.length >= 30) return endpoints
    }
  }
  if (!endpoints.length) throw Error('invalidSpec')
  return endpoints
}
