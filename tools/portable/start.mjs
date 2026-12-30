// Runs from the unpacked portable distribution. No npm install or git checkout.
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

const env = process.env
const windows = ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA']
  .map((name) => env[name])
  .filter(Boolean)
  .flatMap((folder) => [
    join(folder, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    join(folder, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ])
const mac = ['/Applications', join(homedir(), 'Applications')].flatMap((folder) =>
  ['Google Chrome', 'Microsoft Edge', 'Chromium'].map((name) =>
    join(folder, name + '.app', 'Contents', 'MacOS', name),
  ),
)
const linux = [
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium-browser',
  '/usr/bin/microsoft-edge',
]
const candidates = process.platform === 'win32' ? windows : process.platform === 'darwin' ? mac : linux
const browser = [env.HAMOMO_CHROMIUM, ...candidates].find((path) => path && existsSync(path))
if (!browser) {
  console.error(
    '未找到浏览器。请安装 Chrome、Edge 或 Chromium，也可以用 HAMOMO_CHROMIUM 指定浏览器路径。',
  )
  console.error('Install Chrome, Edge or Chromium, or set HAMOMO_CHROMIUM to its executable.')
  process.exitCode = 1
} else {
  env.HAMOMO_CHROMIUM = browser
  env.HOST = '127.0.0.1'
  env.PORT = '4100'
  if (env.HAMOMO_PUBLIC_ORIGIN) env.HAMOMO_STANDALONE = '1'
  try {
    await import('./apps/server/dist/index.js')
    if (env.HAMOMO_STANDALONE) {
      console.log('已启用站主登录，请通过配置好的 HTTPS 反向代理访问。')
    } else {
      const url = 'http://127.0.0.1:4100/'
      console.log('本机完整版已启动。请保留这个窗口，按 Ctrl+C 停止。')
      console.log('Keep this window open while you use Hamomo. Press Ctrl+C to stop.')
      if (!process.argv.includes('--no-open')) {
        const open = spawn(browser, [url], { stdio: 'ignore', detached: true })
        open.on('error', () => console.log('Open ' + url))
        open.unref()
      }
    }
  } catch (error) {
    console.error(
      error.code === 'EADDRINUSE'
        ? '端口 4100 已被使用。Port 4100 is already in use.'
        : '启动失败。请检查解压目录、配置和数据目录权限。Check the extracted files, settings and data directory.',
    )
    process.exitCode = 1
  }
}
