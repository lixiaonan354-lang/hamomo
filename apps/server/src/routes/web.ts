import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { FastifyInstance, FastifyRequest } from 'fastify'

const types: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.html': 'text/html; charset=utf-8',
}

const install =
  '<link rel="manifest" href="/site.webmanifest"><link rel="apple-touch-icon" href="/app-192.png"><meta name="apple-mobile-web-app-capable" content="yes">'
const sizes = [192, 512]
const manifest = {
  id: '/',
  name: 'Hamomo · 灰模',
  short_name: 'Hamomo',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#090c20',
  theme_color: '#090c20',
  icons: sizes.map((n) => ({ src: '/app-' + n + '.png', sizes: n + 'x' + n, type: 'image/png' })),
}
type Entry = { root: string; temporary: boolean; signedIn: (req: FastifyRequest) => boolean }

function prepare(content: Buffer, type: string) {
  const zipped = /^(?:text|image\/svg)/.test(type) ? gzipSync(content) : undefined
  return { content, zipped }
}

// Serve only Vite's known assets. A URL is never converted to a user-controlled filesystem path.
export function registerWeb(app: FastifyInstance, root: string, owner?: Entry) {
  const html = readFileSync(join(root, 'index.html'), 'utf8').replace(
    '<head>',
    '<head><meta name="hamomo-api" content="1">' +
      (owner ? '<meta name="hamomo-owner" content="1">' + install : '') +
      (owner?.temporary ? '<meta name="hamomo-temporary" content="1">' : ''),
  )
  const login =
    owner &&
    prepare(
      Buffer.from(
        readFileSync(join(owner.root, 'index.html'), 'utf8').replace('<head>', '<head>' + install),
      ),
      types['.html']!,
    )
  const theme = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
  const allowed = theme ? " 'sha256-" + createHash('sha256').update(theme).digest('base64') + "'" : ''
  const policy =
    "default-src 'self'; script-src 'self'" +
    allowed +
    "; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  function mount(route: string, content: Buffer, type: string, immutable = false) {
    const main = prepare(content, type)
    const page = type.startsWith('text/html')
    app.get(route, async (req, reply) => {
      const atDoor = page && owner && login && !owner.signedIn(req)
      const file = atDoor && login ? login : main
      reply
        .type(type)
        .header(
          'Cache-Control',
          immutable ? 'public, max-age=31536000, immutable' : owner ? 'no-store' : 'no-cache',
        )
      if (page)
        reply.header(
          'Content-Security-Policy',
          atDoor
            ? "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
            : policy,
        )
      if (file.zipped) {
        reply.header('Vary', owner && page ? 'Cookie, Accept-Encoding' : 'Accept-Encoding')
        if (
          req.headers['accept-encoding']
            ?.split(',')
            .some((v) => /^gzip(?:\s*;\s*q=(?:1(?:\.0*)?|0\.\d*[1-9]\d*))?$/i.test(v.trim()))
        )
          return reply.header('Content-Encoding', 'gzip').send(file.zipped)
      }
      return reply.send(file.content)
    })
  }
  function mountAssets(directory: string, prefix: string) {
    for (const file of readdirSync(join(directory, prefix), { withFileTypes: true })) {
      if (!file.isFile() || !/^[\w.-]+$/.test(file.name)) continue
      const type = types[extname(file.name)]
      if (type && !type.startsWith('text/html'))
        mount(
          '/' + prefix + '/' + file.name,
          readFileSync(join(directory, prefix, file.name)),
          type,
          true,
        )
    }
  }
  for (const route of ['/', '/index.html']) mount(route, Buffer.from(html), types['.html']!)
  mount('/mark.svg', readFileSync(join(root, 'mark.svg')), types['.svg']!)
  mountAssets(root, 'assets')
  if (owner) {
    mountAssets(owner.root, 'entry')
    for (const n of sizes) {
      const name = 'app-' + n + '.png'
      mount('/' + name, readFileSync(join(owner.root, name)), types['.png']!)
    }
    mount(
      '/site.webmanifest',
      Buffer.from(JSON.stringify(manifest)),
      'application/manifest+json; charset=utf-8',
    )
  }
}
