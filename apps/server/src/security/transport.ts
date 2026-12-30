import http from 'node:http'
import https from 'node:https'
import { isIP } from 'node:net'
import { extname } from 'node:path'
import { HttpsProxyAgent } from 'https-proxy-agent'
import { getProxyForUrl } from 'proxy-from-env'
import { pause } from '@hamomo/shared'
import { Rejected, type Validated } from './targetGuard'

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
}
type RequestOptions = {
  method?: 'GET' | 'HEAD' | 'POST'
  body?: string
  signal: AbortSignal
  userAgent?: string
}
type Payload = { status: number; headers: Record<string, string>; body: Buffer; ms: number }
const staticOrigin = 'https://prototype.invalid'
const offline = () => ({
  status: 404,
  headers: { 'content-type': 'text/plain' },
  body: Buffer.from('404'),
  ms: 0,
})

export class ProxyFailure extends Rejected {
  constructor() {
    super('proxyFailed')
  }
}

// Use CONNECT for both schemes. An ordinary forward proxy would resolve the
// hostname again. Only the vetted address may be used as the tunnel endpoint.
function outboundAgent(origin: string, signal: AbortSignal) {
  if (process.env.HAMOMO_USE_ENV_PROXY !== '1') return false
  const proxy = getProxyForUrl(origin)
  if (!proxy) return false
  try {
    const url = new URL(proxy)
    if (!['http:', 'https:'].includes(url.protocol)) throw new ProxyFailure()
    // Also cancel the connection to the proxy while waiting for CONNECT.
    const options = { signal, keepAlive: false, maxSockets: 1 }
    return new HttpsProxyAgent(url, options)
  } catch {
    throw new ProxyFailure()
  }
}

// One queue covers the browser, API and load phases. Even Chromium subresources
// have to pass the same origin, rate, address and byte checks.
export class Transport {
  private next = 0
  private used = 0
  private inflight = 0
  private reserved = 0
  readonly url: URL
  constructor(
    readonly validated: Validated,
    private readonly headers?: Record<string, string>,
    private heldForObservation: 0 | 3 = 0,
  ) {
    this.url = validated.target?.url ?? new URL(validated.assets?.entry ?? '/', staticOrigin)
  }
  get remaining() {
    return (this.validated.target?.requestBudget ?? 0) - this.used - this.heldForObservation
  }
  releaseObservationBudget() {
    this.heldForObservation = 0
  }
  get local() {
    return this.validated.target?.local ?? true
  }
  get workers() {
    return this.validated.target?.workers ?? 1
  }
  get busy() {
    return this.inflight
  }
  allows(url: URL) {
    return (
      url.origin === this.url.origin &&
      !url.username &&
      !url.password &&
      url.protocol === this.url.protocol &&
      url.href.length < 4096
    )
  }
  private async acquire(signal: AbortSignal) {
    const target = this.validated.target!
    if (this.remaining <= 0 || this.reserved >= 60) throw new Rejected('requestLimit')
    this.used++
    this.reserved++
    try {
      while (true) {
        signal.throwIfAborted()
        const wait = this.next - performance.now()
        if (wait <= 0 && this.inflight < target.workers) {
          this.next = performance.now() + 1000 / target.requestsPerSecond
          this.inflight++
          return
        }
        await pause(Math.max(5, wait), signal)
      }
    } finally {
      this.reserved--
    }
  }
  async fetch(url: URL, options: RequestOptions): Promise<Payload> {
    if (!this.allows(url)) throw new Rejected('blockedTarget')
    const { signal, userAgent, method = 'GET', body } = options
    signal.throwIfAborted()
    const { target, assets } = this.validated
    if (assets) {
      if (method !== 'GET') return offline()
      const path = decodeURIComponent(url.pathname)
      const file = assets.files.get(path)
      if (!file) return offline()
      return {
        status: 200,
        body: file,
        headers: { 'content-type': types[extname(path).toLowerCase()] ?? 'application/octet-stream' },
        ms: 0,
      }
    }
    if (!target || (!target.local && method === 'POST') || (body && body.length > 8192))
      throw new Rejected('blockedTarget')
    await this.acquire(signal)
    const start = performance.now()
    try {
      const secure = url.protocol === 'https:'
      const request = secure ? https.request : http.request
      const hostname = target.url.hostname.replace(/^\[|\]$/g, '')
      const deadline = AbortSignal.any([signal, AbortSignal.timeout(8000)])
      const agent = target.local ? false : outboundAgent(target.url.origin, deadline)
      let connected = !agent
      if (agent)
        agent.once('proxyConnect', ({ statusCode }: { statusCode: number }) => {
          connected = statusCode === 200
        })
      // Keep the vetted IP as the destination, even for a proxy tunnel.
      // TLS and Host retain the original name. No ambient cookies or automatic redirects.
      return await new Promise<Payload>((resolve, reject) => {
        const req = request(
          {
            hostname: target.address,
            port: target.url.port || (secure ? 443 : 80),
            path: url.pathname + url.search,
            method,
            servername: isIP(hostname) ? undefined : hostname,
            agent,
            signal: deadline,
            headers: {
              host: target.url.host,
              'user-agent': userAgent ?? 'Hamomo QA/1.0',
              'accept-encoding': 'identity',
              ...(body
                ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) }
                : {}),
              ...(target.local ? this.headers : undefined),
            },
          },
          (res) => {
            // A gateway rejection is not a response from the tested website.
            if (!connected) {
              res.destroy()
              reject(new ProxyFailure())
              return
            }
            const chunks: Buffer[] = []
            let bytes = 0
            res.on('data', (chunk: Buffer) => {
              bytes += chunk.length
              if (bytes > 3 * 1024 * 1024) {
                res.destroy(new Error('responseLimit'))
                return
              }
              chunks.push(chunk)
            })
            res.once('error', reject)
            res.once('end', () => {
              const headers: Record<string, string> = {}
              for (const name of [
                'content-type',
                'content-language',
                'content-encoding',
                'content-security-policy',
                'cache-control',
                'x-content-type-options',
              ]) {
                const value = res.headers[name]
                if (typeof value === 'string') headers[name] = value
              }
              const redirect = res.headers.location
              if (redirect) {
                try {
                  const next = new URL(redirect, url)
                  if (this.allows(next)) headers.location = next.href
                } catch {
                  /* Never forward an invalid redirect. */
                }
              }
              resolve({
                status: res.statusCode ?? 0,
                body: Buffer.concat(chunks),
                headers,
                ms: Math.max(1, Math.round(performance.now() - start)),
              })
            })
          },
        )
        req.once('error', (error) => reject(connected || signal.aborted ? error : new ProxyFailure()))
        req.end(body)
      })
    } finally {
      this.inflight--
    }
  }
}
