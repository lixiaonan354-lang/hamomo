import { Parser } from 'htmlparser2'
import { keywords } from './analysis'

const ignored = new Set([
  'script',
  'style',
  'svg',
  'template',
  'noscript',
  'iframe',
  'object',
  'canvas',
  'code',
  'pre',
  'textarea',
])
// An inert tokenizer keeps remote markup out of the DOM. No script evaluation,
// external references, form values, data attributes or storage access.
export function pageKeywords(html: string) {
  let depth = 0,
    hidden = 0,
    heading = 0,
    title = '',
    body = '',
    metadata = ''
  const parser = new Parser({
    onopentag(name, attributes) {
      depth++
      if (hidden) return
      if (
        ignored.has(name) ||
        'hidden' in attributes ||
        attributes['aria-hidden'] === 'true' ||
        'data-private' in attributes
      ) {
        hidden = depth
        return
      }
      if (
        name === 'meta' &&
        ['description', 'og:title', 'og:description', 'keywords'].includes(
          (attributes.name || attributes.property || '').toLowerCase(),
        ) &&
        metadata.length < 2048
      )
        metadata += ' ' + (attributes.content ?? '').slice(0, 512)
      if (!heading && ['title', 'h1', 'h2'].includes(name)) heading = depth
      if (body.length < 16000 && attributes['aria-label'])
        body += ' ' + attributes['aria-label'].slice(0, 80)
    },
    ontext(text) {
      if (hidden) return
      if (heading && title.length < 2048) title += ' ' + text.slice(0, 512)
      else if (body.length < 16000) body += ' ' + text.slice(0, 1024)
    },
    onclosetag() {
      if (hidden === depth) hidden = 0
      if (heading === depth) heading = 0
      depth--
    },
  })
  parser.end(html.slice(0, 256 * 1024))
  const primary = keywords(title + ' ' + metadata)
  return { primary, body: keywords(body) }
}
