import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'

export function openChromium() {
  const executablePath = [
    process.env.HAMOMO_CHROMIUM,
    chromium.executablePath(),
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].find((file) => file && existsSync(file))
  return chromium.launch({ executablePath, headless: true })
}
export async function openShowcase() {
  const server = await preview({
    root: resolve('apps/web'),
    configFile: false,
    base: '/hamomo/',
    logLevel: 'error',
    preview: { host: '127.0.0.1', port: 0, open: false },
  })
  try {
    const browser = await openChromium()
    const port = server.httpServer.address().port
    const url = 'http://127.0.0.1:' + port + '/hamomo/'
    return {
      url,
      browser,
      close: async () => {
        await browser.close()
        await server.close()
      },
    }
  } catch (error) {
    await server.close()
    throw error
  }
}
