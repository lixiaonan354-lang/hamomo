// Only the authenticated server includes this marker. Never reinterpret a
// disconnected session as a demo and never repeat a submitted mission.
export const ownerWorkspace = Boolean(document.querySelector('meta[name="hamomo-owner"]'))
export const temporaryStorage = Boolean(document.querySelector('meta[name="hamomo-temporary"]'))
const change = 'hamomo.logout'
let expiry: number | undefined
let leaving = false
function exit() {
  if (leaving) return
  leaving = true
  document.documentElement.style.visibility = 'hidden'
  location.reload()
}
if (ownerWorkspace) {
  window.addEventListener('storage', (e) => {
    if (e.key === change) exit()
  })
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) exit()
  })
}
export async function serviceFetch(path: string, init?: RequestInit) {
  const response = await fetch(path, init)
  if (ownerWorkspace) {
    if (response.status === 401) exit()
    const ms = Number(response.headers.get('X-Hamomo-Session-Ms'))
    if (ms > 0 && ms <= 43200000) {
      window.clearTimeout(expiry)
      expiry = window.setTimeout(exit, ms)
    }
  }
  return response
}
export async function signOut() {
  if (!ownerWorkspace) return false
  try {
    const response = await fetch('/api/owner/logout', {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    })
    if (response.status !== 204 && response.status !== 401) return false
    // No credentials or profile data in storage. Signal other local tabs only.
    try {
      localStorage.setItem(change, String(Date.now()))
    } catch {
      /* storage can be disabled */
    }
    exit()
    return true
  } catch {
    return false
  }
}
