import { setTimeout, clearTimeout } from 'node:timers'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

// Exercise the distributed bundle in a fresh process with an empty database.
// A demo must never be required to initialize live rules or redaction.
export async function withProduction(run, settings = {}) {
  await mkdir('dist', { recursive: true })
  const data = await mkdtemp(resolve('dist', 'production-test-'))
  const server = spawn(process.execPath, ['apps/server/dist/index.js'], {
    stdio: ['ignore', 'pipe', 'inherit'],
    env: {
      ...process.env,
      ...settings,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: '0',
      HAMOMO_DATA_DIR: data,
    },
  })
  const exit = once(server, 'exit')
  const stdout = createInterface({ input: server.stdout })
  try {
    const [line] = await once(stdout, 'line', { signal: AbortSignal.timeout(12000) })
    const origin = line.match(/^Hamomo · (http:\/\/127\.0\.0\.1:\d+)$/)?.[1]
    assert.ok(origin)
    return await run(origin, data)
  } finally {
    stdout.close()
    server.kill('SIGTERM')
    const timer = setTimeout(() => server.kill('SIGKILL'), 12000)
    const [code] = await exit
    clearTimeout(timer)
    await rm(data, { recursive: true, force: true })
    assert.equal(code, 0, 'production process must exit cleanly on SIGTERM')
  }
}
