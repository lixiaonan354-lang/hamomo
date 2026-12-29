import { redact, type Advisor } from '@hamomo/shared'
import { localHost, parseTarget } from '../security/targetGuard'
import type { Job } from '../orchestrator/service'

export function providerRequest(options: Advisor, prompt: string) {
  const { key, model, provider } = options
  if (provider === 'zero') return
  if (provider !== 'ollama' && !key) throw Error('missingCredential')
  const messages = [{ role: 'user', content: prompt }]
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  let url: string, body: unknown
  switch (provider) {
    case 'openai':
      url = 'https://api.openai.com/v1/chat/completions'
      headers.authorization = 'Bearer ' + key
      body = { model: model ?? 'gpt-4.1-mini', messages, max_completion_tokens: 400 }
      break
    case 'anthropic':
      url = 'https://api.anthropic.com/v1/messages'
      headers['x-api-key'] = key!
      headers['anthropic-version'] = '2023-06-01'
      body = { model: model ?? 'claude-sonnet-4-5', messages, max_tokens: 400 }
      break
    case 'gemini':
      url =
        'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(model ?? 'gemini-2.5-flash') +
        ':generateContent'
      headers['x-goog-api-key'] = key!
      body = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 400 } }
      break
    case 'ollama': {
      const base = parseTarget(options.endpoint || 'http://127.0.0.1:11434')
      if (!localHost(base) || base.port !== '11434' || base.protocol !== 'http:')
        throw Error('ollamaOnly')
      url = base.origin + '/api/chat'
      body = { model: model ?? 'llama3.2', messages, stream: false, options: { num_predict: 400 } }
      break
    }
  }
  return { url, headers, body: JSON.stringify(body) }
}
function read(entry: unknown, path: (number | string)[]): unknown {
  return path.reduce<unknown>(
    (value, k) =>
      typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[k] : undefined,
    entry,
  )
}
export function extractReply(provider: Advisor['provider'], data: unknown) {
  const path = {
    zero: [],
    openai: ['choices', 0, 'message', 'content'],
    anthropic: ['content', 0, 'text'],
    gemini: ['candidates', 0, 'content', 'parts', 0, 'text'],
    ollama: ['message', 'content'],
  }[provider]
  const out = read(data, path)
  if (typeof out !== 'string' || !out.trim()) throw Error('invalidReply')
  return out.trim().slice(0, 1800)
}
// Only categorical and numerical measurements are passed by callers. No DOM, URL, logs, headers or user prose.
export async function advise(
  job: Job,
  purpose: 'impression' | 'patch',
  signals: Record<string, string | number>,
) {
  const options = job.input.advisor
  if (!options || options.provider === 'zero') return
  const task =
    purpose === 'impression'
      ? 'Give one brief, specific UX observation about this measurement in the indicated locale.'
      : 'Suggest one short defensive UI or reliability fix snippet for this observation. Plain code only. No shell commands.'
  try {
    const req = providerRequest(options, task + '\n' + JSON.stringify(signals))
    if (!req) return
    const response = await fetch(req.url, {
      method: 'POST',
      headers: req.headers,
      body: req.body,
      redirect: 'error',
      signal: AbortSignal.any([job.signal, AbortSignal.timeout(7500)]),
    })
    if (!response.ok || !response.body) throw Error('providerFailure')
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    while (true) {
      const part = await reader.read()
      if (part.done) break
      size += part.value.length
      if (size > 65536) {
        await reader.cancel()
        throw Error('providerFailure')
      }
      chunks.push(part.value)
    }
    return redact(
      extractReply(options.provider, JSON.parse(Buffer.concat(chunks).toString())),
      options.key ? [options.key] : [],
    )
  } catch {
    if (!job.signal.aborted) job.emit({ type: 'notice', code: 'advisorFallback' })
    return undefined
  }
}
