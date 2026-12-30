// Exercise only an explicitly unpacked distribution. No app installed in
// this repository can satisfy the browser or server part of this test.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { clearTimeout, setTimeout } from 'node:timers'

assert.ok(process.argv[2], 'Supply the path of the extracted Hamomo directory')
const cwd = resolve(process.argv[2])
const windows = process.platform === 'win32'
const executable = join(cwd, 'runtime', windows ? 'node.exe' : 'node')
for (const path of [
  executable,
  join(cwd, 'runtime', 'LICENSE'),
  join(cwd, 'notices', '@fontsource-variable', 'inter', 'LICENSE'),
])
  assert.ok((await stat(path)).isFile())
const data = await mkdtemp(join(tmpdir(), 'Hamomo test '))
const env = { ...process.env, HAMOMO_DATA_DIR: data }
for (const key of Object.keys(env)) {
  if (/^(?:RENDER_|RAILWAY_|HAMOMO_(?!DATA_DIR$)|NODE_PATH$)/.test(key)) delete env[key]
}
const entry = process.platform === 'darwin' ? 'Hamomo.command' : 'hamomo.sh'
const server = spawn(
  windows ? executable : join(cwd, entry),
  windows ? ['start.mjs', '--no-open'] : ['--no-open'],
  {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'inherit'],
  },
)
const exit = once(server, 'exit')
const stdout = createInterface({ input: server.stdout })
try {
  const [line] = await Promise.race([
    once(stdout, 'line', { signal: AbortSignal.timeout(18000) }),
    exit,
  ])
  const local = 'http://127.0.0.1:4100'
  assert.equal(line, 'Hamomo · ' + local)
  process.env.HAMOMO_URL = local
  await import('./smoke.mjs')
  assert.ok((await stat(join(data, 'hamomo.sqlite'))).isFile())
  console.log('Portable release passed real Chromium checks on', process.platform, process.arch)
} finally {
  stdout.close()
  server.kill('SIGTERM')
  const timer = setTimeout(() => server.kill('SIGKILL'), 12000)
  await exit
  clearTimeout(timer)
  await rm(data, { recursive: true, force: true, maxRetries: 5 })
}
