// Exercise only an explicitly unpacked distribution. No app installed in
// this repository can satisfy the browser or server part of this test.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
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
const host = process.platform + '-' + process.arch
const platform = new Map([
  ['linux-x64', 'Linux-x64'],
  ['win32-x64', 'Windows-x64'],
  ['darwin-arm64', 'Mac-Apple'],
  ['darwin-x64', 'Mac-Intel'],
]).get(host)
assert.ok(platform, 'Unsupported desktop test host ' + host)
if (process.argv[3]) assert.equal(platform, process.argv[3], 'Wrong host for this desktop archive')
if (process.env.GITHUB_ACTIONS === 'true') {
  assert.equal(
    process.env.RUNNER_ARCH,
    process.arch.toUpperCase(),
    'Use the native runner architecture',
  )
}
for (const path of [
  executable,
  join(cwd, 'runtime', 'LICENSE'),
  join(cwd, 'notices', '@fontsource-variable', 'inter', 'LICENSE'),
])
  assert.ok((await stat(path)).isFile())
const env = { ...process.env, NODE_OPTIONS: '' }
for (const key of Object.keys(env)) {
  if (/^(?:RENDER_|RAILWAY_|HAMOMO_|NODE_PATH$)/.test(key)) delete env[key]
}
// A translated Intel executable can start successfully on Apple silicon.
// Check the bundled runtime before the browser smoke test creates any data.
const runtime = execFileSync(executable, ['--print', 'process.platform + "-" + process.arch'], {
  cwd,
  env,
  encoding: 'utf8',
  timeout: 15000,
  maxBuffer: 1024,
}).trim()
assert.equal(runtime, host, 'The packaged runtime must match the native test host')
console.log('Native runtime verified', platform, runtime)
const data = await mkdtemp(join(tmpdir(), 'Hamomo test '))
env.HAMOMO_DATA_DIR = data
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
