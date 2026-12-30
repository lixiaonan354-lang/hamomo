// Local TLS only. No hosting account, public DNS, real credential or external
// website is used in this test. Node and Chromium run the release bundles.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { request } from 'node:http'
import { createServer } from 'node:https'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as wait } from 'node:timers/promises'
import { gzipSync } from 'node:zlib'
import { openChromium } from './browser.mjs'
import { withProduction } from './production.mjs'

const owner = 'apps/server/dist/owner'
let bytes = gzipSync(await readFile(owner + '/index.html')).length
let textureBytes = 0
for (const asset of await readdir(owner + '/entry')) {
  if (/\.(js|css)$/.test(asset)) bytes += gzipSync(await readFile(owner + '/entry/' + asset)).length
  if (asset.endsWith('.webp')) textureBytes += (await readFile(owner + '/entry/' + asset)).length
}
assert.ok(bytes < 20000, 'sign-in markup and code exceed the 20 kB gzip budget')
assert.ok(textureBytes > 0 && textureBytes < 280000, 'sign-in art must fit in 280 kB')

async function gateway() {
  await mkdir('dist', { recursive: true })
  const cwd = await mkdtemp(resolve('dist', 'local-cert-'))
  try {
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '1',
        '-subj',
        '/CN=127.0.0.1',
        '-addext',
        'subjectAltName=IP:127.0.0.1',
        '-keyout',
        'local.key',
        '-out',
        'local.crt',
      ],
      { cwd, stdio: 'ignore' },
    )
    const key = await readFile(cwd + '/local.key')
    const cert = await readFile(cwd + '/local.crt')
    const server = createServer({ key, cert })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return server
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}

function forward(server, upstream) {
  const target = new URL(upstream)
  assert.equal(target.hostname, '127.0.0.1')
  server.on('request', (req, res) => {
    const proxy = request(
      {
        hostname: target.hostname,
        port: target.port,
        path: req.url,
        method: req.method,
        headers: req.headers,
      },
      (response) => {
        res.writeHead(response.statusCode, response.headers)
        response.pipe(res)
      },
    )
    res.on('close', () => proxy.destroy())
    proxy.on('error', () => res.destroy())
    req.pipe(proxy)
  })
}

async function exercise(origin, password) {
  const browser = await openChromium()
  try {
    const ctx = await browser.newContext({
      // Only the ephemeral loopback certificate above is self-signed.
      ignoreHTTPSErrors: true,
      baseURL: origin,
      locale: 'zh-CN',
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    })
    const issues = []
    await ctx.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.origin === origin) return route.continue()
      issues.push('off-site request: ' + url.hostname)
      return route.abort()
    })
    ctx.on('page', (p) => {
      p.on('pageerror', (e) => issues.push(e.message))
      p.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') issues.push(m.text())
      })
      p.setDefaultTimeout(12000)
    })
    await ctx.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) =>
        console.error('Blocked by CSP', e.violatedDirective),
      )
    })
    const p = await ctx.newPage()
    const check = async (path) => (await ctx.request.get(path, { timeout: 6000 })).status()
    assert.equal(await check('/healthz'), 200)
    assert.equal(await check('/api/missions'), 401)
    const entry = await p.goto('/#launch')
    assert.equal(entry.headers()['cache-control'], 'no-store')
    assert.equal(await p.locator('meta[name="hamomo-api"]').count(), 0)
    const manifest = await (await ctx.request.get('/site.webmanifest')).json()
    assert.equal(manifest.display, 'standalone')
    for (const icon of manifest.icons) assert.equal(await check(icon.src), 200)
    for (const [width, height, locale] of [
      [320, 568, 'en-US'],
      [844, 390, 'ja-JP'],
      [390, 844, 'zh-CN'],
    ]) {
      await p.setViewportSize({ width, height })
      await p.locator('#language').selectOption(locale)
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
      const button = await p.locator('#enter').boundingBox()
      assert.ok(button && button.y >= 0 && button.y + button.height <= height)
    }
    await p.locator('#motion').tap()
    await p.locator('#password').fill(password)
    await p.locator('#enter').tap()
    await p.locator('.service-state.ready').waitFor()
    await p.getByRole('note').filter({ hasText: '临时存储' }).waitFor()
    const cookie = (await ctx.cookies()).find((c) => c.name === '__Host-hamomo')
    assert.ok(cookie?.secure && cookie.httpOnly && cookie.sameSite === 'Lax')
    assert.equal(await p.evaluate(() => document.cookie.includes('hamomo')), false)
    assert.equal(await check('/api/missions'), 200)
    await p.locator('.portal-hero .text-action').tap()
    await p.locator('.observatory .stars[data-renderer]').waitFor()
    await p.locator('.sky-back').tap()

    // A real (non-demo) browser task on our in-memory fixture, through the
    // same protected routes that a signed-in operator uses.
    const result = await ctx.request.post('/api/missions', {
      headers: { origin },
      data: {
        config: {
          mode: 'static',
          target: 'prototype',
          duration: 'rapid',
          mix: 'real',
          sensitivity: 'standard',
          profile: { category: 'saas', squadSize: 5, cohortSize: 2 },
        },
        files: [
          {
            name: 'index.html',
            base64: Buffer.from(
              '<!doctype html><html lang="en"><title>Test</title><h1>Test workspace</h1></html>',
            ).toString('base64'),
          },
        ],
      },
    })
    assert.equal(result.status(), 202)
    const path = '/api/missions/' + (await result.json()).id
    const stream = await ctx.request.get(path + '/stream', { timeout: 60000 })
    assert.equal(stream.status(), 200)
    assert.match(await stream.text(), /"type":"completed"/)
    const report = await (await ctx.request.get(path)).json()
    const audits = report.explorers.filter((e) => e.action === 'audit')
    assert.equal(audits.length, 2)
    assert.ok(audits.every((a) => a.status === 200 && a.screenshot && a.ux?.loaded))
    const shot = audits[0].screenshot
    const picture = await ctx.request.get(shot)
    assert.equal(picture.headers()['content-type'], 'image/jpeg')
    assert.equal(picture.headers()['cache-control'], 'no-store')
    const other = await ctx.newPage()
    await other.goto('/#society')
    await other.locator('.topbar').waitFor()
    await p.getByRole('button', { name: '设置', exact: true }).tap()
    await p.getByRole('button', { name: '手机访问' }).tap()
    await p.getByRole('img', { name: '工作台网址二维码' }).waitFor()
    assert.equal(await p.locator('#phone-site code').innerText(), origin + '/')
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390)
    await p.getByRole('button', { name: '手机访问' }).tap()
    await p.getByRole('button', { name: '退出登录' }).tap()
    for (const page of [p, other]) await page.locator('#password').waitFor()
    for (const route of [path, path + '/stream', shot]) assert.equal(await check(route), 401)
    assert.deepEqual(issues, [])
    console.log(
      'Standalone HTTPS: ' +
        bytes +
        ' B gzip login, galaxy, 2 real browser profiles, SSE, screenshots, two-tab logout, zero off-site browser calls.',
    )
  } finally {
    await browser.close()
  }
}
async function verifyBackup(data) {
  // Snapshot a live service, then restore into an empty private volume.
  const script = await readFile('tools/site/snapshot.mjs', 'utf8')
  const snapshot = (dir, mode, input) =>
    execFileSync(process.execPath, ['--input-type=module', '-e', script, mode], {
      env: { ...process.env, HAMOMO_DATA_DIR: dir },
      input,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
  const saved = snapshot(data, 'backup')
  const target = await mkdtemp(resolve('dist', 'restore-'))
  try {
    assert.throws(() => snapshot(target, 'restore', Buffer.from('incomplete')))
    assert.deepEqual(await readdir(target), [])
    snapshot(target, 'restore', saved)
    assert.throws(() => snapshot(target, 'restore', saved), /Refusing to replace existing history/)
    const db = new DatabaseSync(resolve(target, 'hamomo.sqlite'), { readOnly: true })
    try {
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM missions').get().n, 1)
      assert.ok(db.prepare('SELECT COUNT(*) AS n FROM artifacts').get().n >= 2)
    } finally {
      db.close()
    }
    console.log('Live SQLite backup, fresh restore and overwrite protection passed.')
  } finally {
    await rm(target, { recursive: true, force: true })
  }
}
// CI also tests a freshly built release image. Match the single-owner
// Compose restrictions and publish to an ephemeral loopback port only.
async function withContainer(run, settings) {
  const docker = (...args) =>
    execFileSync('docker', args, {
      env: { ...process.env, ...settings },
      encoding: 'utf8',
    }).trim()
  const id = docker(
    'run',
    '--rm',
    '--init',
    '--detach',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges:true',
    '--read-only',
    '--tmpfs=/tmp:size=512m,mode=1777',
    '--tmpfs=/data:size=128m,mode=0700,uid=1000,gid=1000',
    '--shm-size=256m',
    '--pids-limit=512',
    '--memory=512m',
    '--memory-swap=512m',
    '--publish=127.0.0.1::4100',
    ...Object.keys(settings).map((key) => '--env=' + key),
    'hamomo-site:smoke',
  )
  try {
    const address = docker('port', id, '4100/tcp')
    const limit = docker('exec', id, 'cat', '/sys/fs/cgroup/memory.max')
    console.log('Test container memory.max:', limit)
    assert.match(address, /^127\.0\.0\.1:\d+$/)
    const upstream = 'http://' + address
    for (let n = 0; n < 35; n++) {
      const ready = await fetch(upstream + '/healthz', { signal: AbortSignal.timeout(1500) }).catch(
        () => null,
      )
      if (ready?.ok && (await ready.text()) === 'OK') return await run(upstream)
      await wait(350)
    }
    throw new Error('Container did not become ready')
  } finally {
    docker('stop', '--time=20', id)
  }
}
const launch = process.argv.includes('--docker') ? withContainer : withProduction
const server = await gateway()
const password = randomBytes(24).toString('hex')
const origin = 'https://127.0.0.1:' + server.address().port
try {
  await launch(
    async (upstream, data) => {
      forward(server, upstream)
      await exercise(origin, password)
      if (data) await verifyBackup(data)
    },
    {
      HAMOMO_STANDALONE: '1',
      HAMOMO_PUBLIC_ORIGIN: origin,
      HAMOMO_OWNER_PASSWORD: password,
      HAMOMO_TEMPORARY_STORAGE: '1',
      HAMOMO_LOW_MEMORY: '1',
    },
  )
} finally {
  server.closeAllConnections()
  server.close()
}
