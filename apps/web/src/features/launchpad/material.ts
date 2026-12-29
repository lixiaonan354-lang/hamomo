import { unzipSync } from 'fflate'
import { parseSpec } from '@hamomo/shared/spec'
import { pageKeywords } from '@hamomo/shared/html'
import { keywords } from '@hamomo/shared/audience'

export type Material = { kind: 'api'; text: string } | { kind: 'html' | 'zip'; file: File }
export type Inspection = { body: string[]; primary: string[]; endpoints?: number }
const limit = 8 * 1024 * 1024
const prefix = 256 * 1024

function invalid(): never {
  throw Error('invalidUpload')
}

export function inspectArchive(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > limit) invalid()
  let total = 0,
    count = 0,
    entry = ''
  const seen = new Set<string>()
  const files = unzipSync(bytes, {
    filter(file) {
      const path = file.name
      if (
        ++count > 100 ||
        !path ||
        path.length > 180 ||
        /^\/|[\\:\0]/.test(path) ||
        path.split('/').includes('..') ||
        seen.has(path) ||
        file.originalSize > limit ||
        (total += file.originalSize) > 2 * limit
      )
        invalid()
      seen.add(path)
      if (path.endsWith('/')) return false
      if (!/\.(?:html?|png|webp|jpe?g|css|m?js|woff2?|svg|json|ico|gif)$/i.test(path)) invalid()
      if (!entry && /(?:^|\/)index\.html$/i.test(path)) {
        entry = path
        return true
      }
      return false
    },
  })
  if (!entry || !files[entry]?.length) invalid()
  return inspectHtml(files[entry]!)
}
function inspectHtml(bytes: Uint8Array) {
  const html = new TextDecoder().decode(bytes.subarray(0, prefix))
  if (
    !/<(?:!doctype\s+html|html|body|head|div|main|p|section|article|title|h1|script|button|form)\b/i.test(
      html.slice(0, 65536),
    )
  )
    invalid()
  return pageKeywords(html)
}

export async function inspectMaterial(input: Material): Promise<Inspection> {
  if (input.kind === 'api') {
    const labels: string[] = []
    const endpoints = await parseSpec(input.text, (label) => labels.push(label))
    // Never inspect operation payloads, auth blocks, remote references or parameter examples.
    const body = keywords(endpoints.map(({ path }) => path).join(' '))
    return { primary: keywords(labels.join(' ')), body, endpoints: endpoints.length }
  }
  if (input.file.size > limit || !input.file.size) invalid()
  if (input.kind === 'html')
    return inspectHtml(new Uint8Array(await input.file.slice(0, prefix).arrayBuffer()))
  return inspectArchive(new Uint8Array(await input.file.arrayBuffer()))
}
