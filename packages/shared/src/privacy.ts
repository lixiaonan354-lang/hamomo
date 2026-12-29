const mask = '[redacted]'
const tokens =
  /\b(?:sk-|gh[pousr]_|github_pat_|AIza|xox[baprs]-|AKIA)[a-zA-Z0-9_-]{10,}|\beyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g
const email = /[\w.+-]{1,128}@[\w.-]{1,256}\.[A-Za-z]{2,}/g

// Persist the origin and useful routing context only. Credentials, query and fragment never travel with it.
export function cleanUrl(text: string) {
  try {
    const u = new URL(text)
    if (!['http:', 'https:'].includes(u.protocol)) return '[private URL]'
    const path = u.pathname.split('/').map((part) => {
      try {
        return decodeURIComponent(part)
      } catch {
        return ''
      }
    })
    const safe = path.map((segment, i) => {
      const key = path[i - 1] ?? ''
      if (
        /^(?:token|password|key|reset|auth|secret|session|signature|invite|bearer|api[-_]?key|access[-_]?token)$/i.test(
          key,
        )
      )
        return mask
      if (/[@?#=;\\/\s]|[a-z0-9_-]{30,}|\p{Cc}|\p{Cf}/iu.test(segment)) return mask
      return encodeURIComponent(segment.replace(tokens, mask)).replaceAll('%5Bredacted%5D', mask)
    })
    return (u.origin + safe.join('/')).replace(tokens, mask)
  } catch {
    return '[private URL]'
  }
}
export function redact(text: string, secrets: string[] = []) {
  // Replace with a single sentinel before expanding the mask. The mask must never
  // become the input to a subsequent substitution, even for single-character keys.
  const values = new Set<string>()
  for (const value of secrets) {
    const secret = value.replaceAll('\0', '')
    if (!secret) continue
    values.add(secret)
    try {
      values.add(encodeURIComponent(secret))
    } catch {
      /* malformed input */
    }
  }
  let result = text.slice(0, 50000).replaceAll('\0', '')
  for (const literal of [...values].sort((a, b) => b.length - a.length))
    result = result.replaceAll(literal, '\0')
  return result
    .replaceAll('\0', mask)
    .slice(0, 50000)
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/https?:\/\/[^\s<>"'`]+/gi, (value) => cleanUrl(value))
    .replace(
      /(?:authorization|proxy-authorization|set-cookie|cookie|x-test-[a-z0-9-]{1,50})\s*["']?\s*[:=]\s*[^\n\r]+/gi,
      (match) => match.split(/[:=]/, 1)[0] + ': ' + mask,
    )
    .replace(/\b(?:bearer|basic)\s+[^\s"',}\]]+/gi, mask)
    .replace(
      /((?:access[_-]?token|refresh[_-]?token|token|x[_-]?api[_-]?key|api[_-]?key|secret|password|passwd|passphrase|session(?:[_-]?id)?|signature|credential|auth|client[_-]?secret|private[_-]?key|csrf|jwt|otp|pwd)\s*["']?\s*[:=]\s*)(?:"[^"\n]*"|'[^'\n]*'|[^\s,;}\]]+)/gi,
      '$1[redacted]',
    )
    .replace(/(\/[^?\s"'<>]{0,1024})\?[^\s"'<>]+/g, '$1')
    .replace(tokens, mask)
    .replace(email, '[email]')
    .slice(0, 50000)
}
