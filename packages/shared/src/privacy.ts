// Strip URL credentials and queries before evidence is persisted or handed to another component.
export function cleanUrl(text: string) {
  try {
    const u = new URL(text)
    if (!['http:', 'https:'].includes(u.protocol)) return '[private URL]'
    return (
      u.origin +
      u.pathname
        .replace(/\/(token|password|key|reset|auth|secret)\/[^/]+/gi, '/$1/[redacted]')
        .replace(/[A-Za-z0-9_=-]{30,}/g, '[redacted]')
    )
  } catch {
    return '[private URL]'
  }
}
export function redact(text: string, secrets: string[] = []) {
  let result = text.slice(0, 50000)
  for (const secret of secrets) if (secret) result = result.replaceAll(secret, '[redacted]')
  return result
    .replace(/https?:\/\/[^\s<>"'`]+/gi, (value) => cleanUrl(value))
    .replace(
      /((?:authorization|proxy-authorization|set-cookie|cookie)\s*["']?\s*[:=]\s*)[^\n\r]+/gi,
      '$1[redacted]',
    )
    .replace(/\b(?:bearer|basic)\s+[^\s"',}\]]+/gi, '[redacted]')
    .replace(
      /((?:access[_-]?token|refresh[_-]?token|token|x[_-]?api[_-]?key|api[_-]?key|secret|password|passwd|session(?:id)?|signature|credential|auth)\s*["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;}\]]+)/gi,
      '$1[redacted]',
    )
    .replace(
      /\b(?:sk-|ghp_|github_pat_|AIza)[a-zA-Z0-9_-]{10,}|\beyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g,
      '[redacted]',
    )
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[email]')
}
