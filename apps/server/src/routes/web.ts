import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { FastifyInstance } from 'fastify'

const types: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.html': 'text/html; charset=utf-8',
}

// Serve only Vite's known assets. A URL is never converted to a user-controlled filesystem path.
export function registerWeb(app: FastifyInstance, root: string) {
  const html = readFileSync(join(root, 'index.html'), 'utf8').replace(
    '<head>',
    '<head><meta name="hamomo-api" content="1">',
  )
  const theme = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
  const allowed = theme ? " 'sha256-" + createHash('sha256').update(theme).digest('base64') + "'" : ''
  const policy =
    "default-src 'self'; script-src 'self'" +
    allowed +
    "; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  function mount(route: string, content: Buffer, type: string, immutable = false) {
    const zipped = /^(?:text|image\/svg)/.test(type) ? gzipSync(content) : undefined
    app.get(route, async (req, reply) => {
      reply
        .type(type)
        .header('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'no-cache')
      if (type.startsWith('text/html')) reply.header('Content-Security-Policy', policy)
      if (zipped) {
        reply.header('Vary', 'Accept-Encoding')
        if (
          req.headers['accept-encoding']
            ?.split(',')
            .some((v) => /^gzip(?:\s*;\s*q=(?:1(?:\.0*)?|0\.\d*[1-9]\d*))?$/i.test(v.trim()))
        )
          return reply.header('Content-Encoding', 'gzip').send(zipped)
      }
      return reply.send(content)
    })
  }
  for (const route of ['/', '/index.html']) mount(route, Buffer.from(html), types['.html']!)
  mount('/mark.svg', readFileSync(join(root, 'mark.svg')), types['.svg']!)
  for (const file of readdirSync(join(root, 'assets'), { withFileTypes: true })) {
    if (!file.isFile() || !/^[\w.-]+$/.test(file.name)) continue
    const type = types[extname(file.name)]
    if (type) mount('/assets/' + file.name, readFileSync(join(root, 'assets', file.name)), type, true)
  }
}
