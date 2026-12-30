import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { buildApp } from './app'
import { ownerSite } from './security/owner'
const production = process.env.NODE_ENV === 'production' || import.meta.url.endsWith('/dist/index.js')
const webRoot = production ? fileURLToPath(new URL('../../web/dist/', import.meta.url)) : undefined
const app = buildApp(join(process.env.HAMOMO_DATA_DIR ?? join(homedir(), '.hamomo'), 'hamomo.sqlite'), {
  webRoot,
  owner: ownerSite(process.env, fileURLToPath(new URL('./owner/', import.meta.url))),
})
const host = process.env.HOST ?? '127.0.0.1'
const port = Number(process.env.PORT ?? 4100)
const address = await app.listen({ port, host })
process.stdout.write('Hamomo · ' + address.replace('://0.0.0.0:', '://127.0.0.1:') + '\n')
let stopping = false
async function shutdown() {
  if (stopping) return
  stopping = true
  try {
    await app.close()
  } catch {
    process.exitCode = 1
  }
}
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void shutdown())
