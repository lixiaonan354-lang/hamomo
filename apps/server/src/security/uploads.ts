import { extname, posix } from 'node:path'
import { fromBuffer, type Entry } from 'yauzl'
import type { Upload } from '@hamomo/shared'
export type Assets = { files: Map<string, Buffer>; entry: string; images: boolean }
const imageExt = ['.jpg', '.jpeg', '.png', '.webp']
const validExt = [
  ...imageExt,
  '.html',
  '.htm',
  '.css',
  '.js',
  '.mjs',
  '.woff',
  '.woff2',
  '.svg',
  '.json',
  '.ico',
  '.gif',
]
const max = 8 * 1024 * 1024
function invalid(): never {
  throw Error('invalidUpload')
}
function validFile(file: string) {
  return (
    !file.startsWith('/') &&
    !file.includes('\\') &&
    !file.includes(':') &&
    !file.includes('\0') &&
    !file.split('/').includes('..') &&
    file.length <= 180
  )
}
function signature(buffer: Buffer, ext: string) {
  if (ext === '.png') return buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
  if (ext === '.webp')
    return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP'
  if (ext === '.jpg' || ext === '.jpeg') return buffer.subarray(0, 3).toString('hex') === 'ffd8ff'
  if (ext === '.html' || ext === '.htm')
    return /<(?:!doctype\s+html|html|body|head|div|main|p|section|article|title|h1|script|button|form)\b/i.test(
      buffer.toString('utf8', 0, 65536),
    )
  return true
}
function archive(data: Buffer) {
  return new Promise<Map<string, Buffer>>((resolve, reject) => {
    const files = new Map<string, Buffer>()
    fromBuffer(
      data,
      { lazyEntries: true, strictFileNames: true, validateEntrySizes: true },
      (err, zip) => {
        if (err || !zip || !zip.entryCount || zip.entryCount > 100) {
          zip?.close()
          reject(Error('invalidUpload'))
          return
        }
        let total = 0,
          failed = false
        function fail() {
          if (failed) return
          failed = true
          zip.close()
          reject(Error('invalidUpload'))
        }
        zip.on('error', fail)
        zip.on('end', () => {
          zip.close()
          resolve(files)
        })
        zip.on('entry', (entry: Entry) => {
          const path = entry.fileName,
            ext = extname(path).toLowerCase()
          if (
            !validFile(path) ||
            entry.isEncrypted() ||
            ((entry.externalFileAttributes >>> 16) & 0xf000) === 0xa000
          )
            return fail()
          if (path.endsWith('/')) {
            zip.readEntry()
            return
          }
          if (
            !validExt.includes(ext) ||
            total + entry.uncompressedSize > 2 * max ||
            entry.uncompressedSize > max ||
            files.has('/' + path)
          )
            return fail()
          zip.openReadStream(entry, (err, stream) => {
            if (err || !stream) return fail()
            const chunks: Buffer[] = []
            stream.on('data', (chunk: Buffer) => {
              total += chunk.length
              if (total > max * 2) {
                stream.destroy()
                fail()
              } else chunks.push(chunk)
            })
            stream.on('error', fail)
            stream.on('end', () => {
              if (failed) return
              const buffer = Buffer.concat(chunks)
              if (!signature(buffer, ext)) return fail()
              files.set('/' + path, buffer)
              zip.readEntry()
            })
          })
        })
        zip.readEntry()
      },
    )
  })
}
export async function readUploads(items: Upload[]): Promise<Assets> {
  if (!items.length || items.length > 6) invalid()
  let total = 0,
    files = new Map<string, Buffer>()
  for (const item of items) {
    const ext = extname(item.name).toLowerCase()
    if (!validFile(item.name) || item.name.includes('/') || !/^[A-Za-z0-9+/]*={0,2}$/.test(item.base64))
      invalid()
    const buffer = Buffer.from(item.base64, 'base64')
    total += buffer.length
    if (!buffer.length || total > max || !signature(buffer, ext)) invalid()
    if (ext === '.zip' && items.length === 1) files = await archive(buffer)
    else if ((ext === '.html' || ext === '.htm') && items.length === 1) files.set('/index.html', buffer)
    else if (imageExt.includes(ext)) files.set('/screen-' + (files.size + 1) + ext, buffer)
    else invalid()
  }
  const images = [...files.keys()].every((path) => imageExt.includes(extname(path).toLowerCase()))
  if (images && (!files.size || files.size > 6)) invalid()
  const entry = images
    ? [...files.keys()][0]
    : [...files.keys()].find((p) => posix.basename(p).toLowerCase() === 'index.html')
  if (!entry) invalid()
  return { files, entry, images }
}
