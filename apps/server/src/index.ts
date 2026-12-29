import { join } from 'node:path'
import { homedir } from 'node:os'
import { buildApp } from './app'
const app = buildApp(join(process.env.HAMOMO_DATA_DIR ?? join(homedir(), '.hamomo'), 'hamomo.sqlite'))
await app.listen({ port: Number(process.env.PORT ?? 4100), host: '127.0.0.1' })
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void app.close())
