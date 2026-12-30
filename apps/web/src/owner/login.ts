import { galaxy } from './stars'

const labels = {
  'zh-CN': {
    name: '中文',
    language: '语言',
    title: '测试工作台',
    intro: '使用部署时设置的站主密码登录。',
    password: '站主密码',
    enter: '登录',
    hide: '隐藏密码',
    show: '显示密码',
    busy: '正在验证…',
    duration: '登录后 12 小时自动退出',
    pause: '暂停星图',
    play: '播放星图',
    invalid: '密码不正确，请重新输入。',
    limited: '尝试次数过多，请在一分钟后重试。',
    cookies: '请允许本站使用 Cookie，再重新登录。',
    network: '暂时无法连接服务，请稍后重试。',
  },
  'en-US': {
    name: 'EN',
    language: 'Language',
    title: 'Test workspace',
    intro: 'Sign in with the owner password set at deployment.',
    password: 'Owner password',
    enter: 'Sign in',
    hide: 'Hide password',
    show: 'Show password',
    busy: 'Signing in…',
    duration: 'Automatic sign-out after 12 hours',
    pause: 'Pause galaxy',
    play: 'Animate galaxy',
    invalid: 'Incorrect password. Try again.',
    limited: 'Too many attempts. Try again in a minute.',
    cookies: 'Allow cookies for this site and sign in again.',
    network: 'Cannot reach the service. Try again shortly.',
  },
  'ja-JP': {
    name: '日本語',
    language: '言語',
    title: 'テスト環境',
    intro: '設置時に設定した管理者パスワードでログインします。',
    password: '管理者パスワード',
    enter: 'ログイン',
    hide: 'パスワードを隠す',
    show: 'パスワードを表示',
    busy: '確認中…',
    duration: '12 時間後に自動ログアウト',
    pause: '星図を一時停止',
    play: '星図を再生',
    invalid: 'パスワードが違います。再入力してください。',
    limited: '試行回数が多すぎます。1 分後に再度お試しください。',
    cookies: 'Cookie を許可して再度ログインしてください。',
    network: '接続できません。しばらくしてからお試しください。',
  },
}
const get = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!
const password = get<HTMLInputElement>('#password')
const enter = get<HTMLButtonElement>('#enter')
const language = get<HTMLSelectElement>('#language')
const reveal = get('#reveal')
const motion = get('#motion')
let preferred = navigator.language
try {
  preferred = localStorage.getItem('hamomo.language') ?? preferred
} catch {
  /* optional */
}
language.value = preferred.startsWith('zh') ? 'zh-CN' : preferred.startsWith('ja') ? 'ja-JP' : 'en-US'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const sky = galaxy(get<HTMLCanvasElement>('canvas'), get<HTMLImageElement>('#cloud'), reduced.matches)
motion.hidden = !sky
let error: 'invalid' | 'limited' | 'network' | 'cookies' | undefined
function update() {
  const locale = language.value as keyof typeof labels
  const copy = labels[locale]
  document.documentElement.lang = locale
  document.title = copy.title + ' · Hamomo'
  get('#lang').textContent = copy.name
  language.ariaLabel = copy.language
  get('h1').textContent = copy.title
  get('#intro').textContent = copy.intro
  password.placeholder = password.ariaLabel = copy.password
  reveal.ariaLabel = password.type === 'password' ? copy.show : copy.hide
  reveal.dataset.visible = String(password.type !== 'password')
  get('#enter span').textContent = enter.disabled ? copy.busy : copy.enter
  get('.duration span').textContent = copy.duration
  get('#error').textContent = error ? copy[error] : ''
  motion.dataset.paused = String(sky?.paused)
  motion.ariaLabel = motion.title = sky?.paused ? copy.play : copy.pause
}
update()
language.onchange = () => {
  try {
    localStorage.setItem('hamomo.language', language.value)
  } catch {
    /* optional */
  }
  update()
}
motion.onclick = () => {
  sky?.setPaused(!sky.paused)
  update()
}
reduced.addEventListener('change', () => {
  sky?.setPaused(reduced.matches)
  update()
})
reveal.onclick = () => {
  password.type = password.type === 'password' ? 'text' : 'password'
  update()
}
password.oninput = () => {
  if (error) {
    error = undefined
    update()
  }
}
get('form').onsubmit = async (e) => {
  e.preventDefault()
  if (enter.disabled || !password.value) return
  enter.disabled = true
  password.readOnly = true
  password.type = 'password'
  error = undefined
  update()
  try {
    const response = await fetch('/api/owner/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: password.value }),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    password.value = ''
    if (response.status === 204) {
      const check = await fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(9000) })
      if (check.ok && (await check.json()).service === 'hamomo') {
        location.reload()
        return
      }
      error = check.status === 401 ? 'cookies' : 'network'
    } else error = response.status === 429 ? 'limited' : response.status === 401 ? 'invalid' : 'network'
  } catch {
    error = 'network'
  }
  password.readOnly = false
  enter.disabled = false
  update()
  if (error === 'invalid') password.focus()
}
