import { buildApp } from './app'
const app = buildApp()
await app.listen({ port: Number(process.env.PORT ?? 4100), host: '127.0.0.1' })
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void app.close())
