import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

// Package from source. The public demo must work from file:// without any API,
// external font, CDNs, modulepreloads or auxiliary files.
const root = resolve('apps/web')
const result = await build({
  root,
  configFile: false,
  envFile: false,
  base: './',
  logLevel: 'error',
  plugins: [react(), tailwind()],
  define: { 'import.meta.env.VITE_API_BASE': 'undefined' },
  build: {
    write: false,
    emptyOutDir: false,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 4 * 1024 * 1024,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const parts = result.output
const read = (name) => {
  const part = parts.find((p) => p.fileName.endsWith(name))
  assert.ok(part)
  return part.type === 'chunk' ? part.code : String(part.source)
}
assert.equal(parts.filter((p) => p.type === 'chunk').length, 1)
const icon = (await readFile(resolve(root, 'public/mark.svg'))).toString('base64')
const html = read('.html')
  .replace('./mark.svg', 'data:image/svg+xml;base64,' + icon)
  .replace(
    /<script type="module"[^>]* src="[^"]+"><\/script>/,
    () => '<script type="module">' + read('.js').replace(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replace(
    /<link rel="stylesheet"[^>]*>/,
    () => '<style>' + read('.css').replace(/<\/style/gi, '<\\/style') + '</style>',
  )
assert.ok(html.includes('data:font/woff2') || html.includes('data:application/font-woff2'))
assert.ok(html.includes('data:image/webp'))
assert.doesNotMatch(html, /<(?:script|link)\b[^>]*(?:src|href)="\.\/assets\//)
await mkdir('dist', { recursive: true })
await writeFile('dist/Hamomo.html', html)
console.log(
  'Offline showcase · dist/Hamomo.html · ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB',
)
