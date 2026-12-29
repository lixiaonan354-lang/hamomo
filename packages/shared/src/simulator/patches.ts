import type { BugFinding, ReportSnapshot } from '../domain'
import type { Endpoint } from '../missions/contracts'
import { cleanUrl } from '../privacy'
import type { ActionableFixPlan, FixKind } from './types'

type Patch = Pick<ActionableFixPlan, 'language' | 'code'>
const patch = (language: Patch['language'], code: string) => ({ language, code })
// Keep observations in the evidence panel. Only bounded, syntax-checked identifiers may enter code.
function selector(b: BugFinding | undefined, fallback: string) {
  const tag = b?.selector
  if (
    !tag ||
    !/^(?:[a-zA-Z][\w-]{0,31})?[.#][a-zA-Z][\w-]{0,49}$|^(?:body|table|main|section|article|img|button|nav|form|div)$/.test(
      tag,
    )
  )
    return fallback
  return tag
}
function pathOf(url: string) {
  try {
    const { pathname } = new URL(cleanUrl(url))
    if (/^\/(?!\/)[a-zA-Z0-9._/-]{0,150}$/.test(pathname)) return pathname
  } catch {
    /* Uploaded prototype */
  }
  return '/'
}
function serverPatch(b: BugFinding | undefined, path: string, endpoints: Endpoint[]) {
  const post = /^POST\b/i.test(b?.detail ?? '')
  const fields = endpoints.find((e) => e.path === path && e.method === 'POST')?.required ?? []
  const keys = fields.filter(
    (k) =>
      /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(k) &&
      !/secret|pass|auth|key|token|constructor|prototype/i.test(k),
  )
  const schema = post
    ? keys.length
      ? 'z.looseObject({\n' +
        [...new Set(keys)].map((k) => '  ' + k + ': z.json(),').join('\n') +
        '\n})'
      : 'z.record(z.string(), z.json())'
    : 'z.record(z.string(), z.string().max(512))'
  const data = post
    ? 'await request.json().catch(() => undefined)'
    : 'Object.fromEntries(new URL(request.url).searchParams)'
  return patch(
    'typescript',
    `import { z } from "zod"

// ${post ? 'POST' : 'GET'} ${path} · adapt field constraints to this endpoint
const Input = ${schema}

export async function handle(
  request: Request,
  execute: (data: z.infer<typeof Input>) => Promise<unknown>
) {
  const parsed = Input.safeParse(${data})
  if (!parsed.success) {
    return Response.json({ error: "INVALID_INPUT" }, { status: 400 })
  }
  return Response.json(await execute(parsed.data))
}`,
  )
}
export function patchFor(
  kind: FixKind,
  s: ReportSnapshot,
  b?: BugFinding,
  endpoints: Endpoint[] = [],
): Patch {
  const path = pathOf(b?.url ?? s.config.target)
  const target = selector(b, '.content')
  const p95 = Math.round(s.peak.p95Ms)
  switch (kind) {
    case 'wrap':
      return patch(
        'css',
        `${target} {
  box-sizing: border-box;
  min-inline-size: 0;
  max-inline-size: 100%;
  overflow-wrap: anywhere;
}
${target} > * { min-inline-size: 0; }
${target} :is(img, video, canvas) {
  max-inline-size: 100%;
  block-size: auto;
}`,
      )
    case 'guard': {
      const key = /reading ['"]([a-zA-Z_$][\w$]{0,48})['"]/.exec(b?.detail ?? '')?.[1] ?? 'value'
      const file = /\b([\w.-]{1,50}\.[cm]?[jt]sx?:\d+(?::\d+)?)\b/i.exec(b?.detail ?? '')?.[1]
      return patch(
        'javascript',
        `// ${file ?? path}
export function readField(record, fallback) {
  return record?.${key} ?? fallback
}`,
      )
    }
    case 'script':
      return patch(
        'javascript',
        `// ${path}
export async function renderSafely(load, render, onFailure) {
  try {
    const data = await load()
    if (data == null) throw new Error("MISSING_DATA")
    render(data)
  } catch (error) {
    onFailure(error)
  }
}`,
      )
    case 'server':
      return serverPatch(b, path, endpoints)
    case 'route':
    case 'transport':
      return patch(
        'javascript',
        `export async function loadPage(signal) {
  const response = await fetch("${path}", { signal })
  if (!response.ok) {
    return { ok: false, status: response.status }
  }
  return { ok: true, response }
}`,
      )
    case 'alt':
      return patch(
        'javascript',
        `// Use the visible action name in the active language.
export function nameControl(label) {
  const el = document.querySelector("${selector(b, 'button:not([aria-label])')}")
  if (!el || !label.trim()) return
  el.setAttribute(el.tagName === "IMG" ? "alt" : "aria-label", label)
}`,
      )
    case 'image':
      return patch(
        'javascript',
        `// ${path}
export function showImageFallback(img, description) {
  const fallback = () => img.replaceWith(document.createTextNode(description))
  if (img.complete && !img.naturalWidth) fallback()
  else img.addEventListener("error", fallback, { once: true })
}`,
      )
    case 'contrast':
      return patch(
        'css',
        `${selector(b, '.body-copy')} {
  color: #242535;
  background-color: #fff;
}
@media (prefers-color-scheme: dark) {
  ${selector(b, '.body-copy')} {
    color: #f4f4fc;
    background-color: #171823;
  }
}`,
      )
    case 'trace':
      return patch(
        'javascript',
        `// ${path} · log categories, never request bodies or credentials.
export function reportFailure(error, presentRetry) {
  const type = error instanceof Error ? error.name : "UnknownError"
  console.error("Operation failed", { type })
  presentRetry()
}`,
      )
    case 'delivery':
      return patch(
        'nginx',
        `# Observed peak P95 ${p95} ms. Set in http {}.
gzip on;
gzip_min_length 1024;
gzip_vary on;
gzip_types application/json text/css application/javascript image/svg+xml;
# Only if the Brotli module is available:
# brotli on;
# brotli_types application/json text/css application/javascript;`,
      )
    case 'compress':
      return patch(
        'nginx',
        `# Inside server {}. Limit to fingerprinted static files.
location ~* "^/assets/.*[.-][a-f0-9]{8,}\\.(css|js|webp|woff2)$" {
    try_files $uri =404;
    add_header Cache-Control "public, max-age=31536000, immutable";
}`,
      )
    case 'shed': {
      const rate = Math.max(1, Math.ceil((s.peak.qps || 1) * 0.75))
      return patch(
        'nginx',
        `# http {} · start in dry-run and calibrate against sustained traffic
limit_req_zone $server_name zone=app_budget:10m rate=${rate}r/s;

# In the existing server {} or location {} block
limit_req zone=app_budget burst=${Math.max(1, Math.round(rate * 0.2))} nodelay;
limit_req_status 429;
limit_req_dry_run on;`,
      )
    }
    case 'steps':
      return patch(
        'javascript',
        `// Move optional fields into an expandable group on the last step.
export function groupOptionalFields(form, label) {
  const fields = form.querySelectorAll("[data-optional]")
  if (!fields.length) return
  const details = document.createElement("details")
  const title = document.createElement("summary")
  title.textContent = label
  fields[0].before(details)
  details.append(title, ...fields)
}`,
      )
    case 'tap':
      return patch(
        'css',
        `@media (pointer: coarse) {
  .actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }
  .actions :is(button, a, [role="button"]) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-inline-size: 44px;
    min-block-size: 44px;
  }
}`,
      )
    case 'skeleton':
      return patch(
        'css',
        `[aria-busy="true"] .placeholder {
  display: block;
  min-block-size: 6rem;
  border-radius: 0.75rem;
  background: currentColor;
  opacity: 0.12;
}
[aria-busy="false"] .placeholder { display: none; }
@media (prefers-reduced-motion: no-preference) {
  [aria-busy="true"] .placeholder {
    animation: loading 1.4s ease-in-out infinite alternate;
  }
  @keyframes loading { to { opacity: 0.22; } }
}`,
      )
    case 'hierarchy':
      return patch(
        'css',
        `.reading-section {
  max-inline-size: min(66ch, 100%);
  margin-inline: auto;
  line-height: 1.6;
  padding-inline: clamp(1rem, 4vw, 2.5rem);
}
.reading-section > * + * { margin-block-start: 1em; }
.reading-section :is(h1, h2, h3) { text-wrap: balance; }`,
      )
    case 'defer':
      return patch(
        'javascript',
        `// ${path} · run before assigning src to below-fold images.
export function deferImage(img, src, width, height) {
  img.width = width
  img.height = height
  img.loading = "lazy"
  img.decoding = "async"
  img.src = src
}`,
      )
  }
}
