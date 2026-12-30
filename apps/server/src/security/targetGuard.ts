import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import ipaddr from 'ipaddr.js'
import { parseSpec, type Endpoint, type Submission } from '@hamomo/shared'
import { readUploads, type Assets } from './uploads'

export class Rejected extends Error {}
type Resolver = (host: string) => Promise<string[]>
const resolve: Resolver = async (host) =>
  (await lookup(host, { all: true, verbatim: true })).map((x) => x.address)
const internalNames =
  /^(?:metadata(?:\..*)?|instance-data(?:\..*)?|.*\.(?:internal|localhost|local|home|lan|onion))$/i
export type GuardedTarget = {
  url: URL
  address: string
  local: boolean
  workers: number
  requestsPerSecond: number
  requestBudget: number
}
export function parseTarget(value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Rejected('invalidTarget')
  }
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.hostname.endsWith('.') ||
    /[\\\r\n]/.test(value)
  )
    throw new Rejected('invalidTarget')
  url.hash = ''
  return url
}
export function localHost(url: URL) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
}
// Resolve exactly once. Every connection must use the resulting address while retaining the original Host and TLS name.
export async function targetGuard(
  value: string,
  authorized: boolean,
  resolver: Resolver = resolve,
): Promise<GuardedTarget> {
  const url = parseTarget(value)
  const name = url.hostname.replace(/^\[|\]$/g, '')
  if (localHost(url)) {
    const port = Number(url.port || (url.protocol === 'https:' ? 443 : 80))
    const ownPort = Number(process.env.PORT ?? 4100)
    if ([ownPort, 22, 2375, 2376, 6379, 9222, 11211].includes(port)) throw new Rejected('blockedTarget')
    return {
      url,
      address: name === 'localhost' ? '127.0.0.1' : name,
      local: true,
      workers: 8,
      requestsPerSecond: 36,
      requestBudget: 1_040_000,
    }
  }
  if (internalNames.test(name) || (!name.includes('.') && !isIP(name)))
    throw new Rejected('blockedTarget')
  if (!authorized) throw new Rejected('authorization')
  if (url.port) throw new Rejected('blockedTarget')
  const addresses = isIP(name) ? [name] : await resolver(name).catch(() => [])
  // Reject mixed DNS answers, private, reserved, carrier, translated and link-local ranges.
  if (
    !addresses.length ||
    addresses.some(
      (address) =>
        !ipaddr.isValid(address) ||
        ipaddr.parse(address).range() !== 'unicast' ||
        address === '168.63.129.16',
    )
  )
    throw new Rejected('blockedTarget')
  return {
    url,
    address: addresses[0]!,
    local: false,
    workers: 1,
    requestsPerSecond: 1,
    requestBudget: 45,
  }
}
export function validSource(value: string) {
  if (!value || /[\p{Cc};&|`$<>]/u.test(value) || value.split(/[\\/]/).includes('..')) return false
  return (
    /^(?:\.\.?[\\/]|~\/|\/|[a-z]:[\\/])[\p{L}\p{N} _.\-\\/]+$/iu.test(value) ||
    /^https:\/\/(?:github\.com|gitlab\.com)\/[\w.-]+\/[\w.-]+\/?$/i.test(value)
  )
}
export interface Validated {
  target?: GuardedTarget
  assets?: Assets
  endpoints?: Endpoint[]
}
export async function validateSubmission(input: Submission, resolver?: Resolver): Promise<Validated> {
  const { config: c } = input
  const demo = c.duration === 'demo'
  if (
    c.personalities ||
    (c.observe && (demo || c.mode !== 'url' || c.duration === 'soak' || !c.readOnly))
  )
    throw new Rejected('invalidRequest')
  if (c.scenario && !demo) throw new Rejected('invalidTarget')
  if (input.source && (c.mode !== 'local' || !validSource(input.source)))
    throw new Rejected('invalidSource')
  if (input.advisor?.provider === 'ollama') {
    const url = parseTarget(input.advisor.endpoint || 'http://127.0.0.1:11434')
    if (
      !localHost(url) ||
      url.protocol !== 'http:' ||
      url.port !== '11434' ||
      url.pathname !== '/' ||
      url.search
    )
      throw new Rejected('ollamaOnly')
  }
  if (c.mode === 'static') {
    if (!input.files?.length) throw new Rejected('invalidUpload')
    return {
      assets: await readUploads(input.files).catch(() => {
        throw new Rejected('invalidUpload')
      }),
    }
  }
  if (input.files) throw new Rejected('invalidUpload')
  const url = parseTarget(c.target)
  if (c.mode === 'local' && !localHost(url)) throw new Rejected('localOnly')
  const target = demo ? undefined : await targetGuard(c.target, c.authorized, resolver)
  if (c.observe && (!target || target.local)) throw new Rejected('invalidRequest')
  if (
    target &&
    !target.local &&
    ((input.headers && Object.keys(input.headers).length) || !c.readOnly || c.duration === 'soak')
  )
    throw new Rejected('publicLimits')
  if (c.mode === 'api') {
    const endpoints = await parseSpec(input.spec ?? '').catch(() => {
      throw new Rejected('invalidSpec')
    })
    for (const endpoint of endpoints) {
      const dest = new URL(endpoint.path, url)
      if (!demo && endpoint.method === 'POST' && (c.readOnly || !endpoint.sample))
        throw new Rejected('postOptIn')
      if (dest.origin !== url.origin || (!target?.local && !demo && endpoint.method === 'POST'))
        throw new Rejected('publicLimits')
    }
    return { target, endpoints }
  }
  return { target }
}
