import type { Page } from 'playwright'
import type { CitizenPersona, ExplorerStep } from '@hamomo/shared'
export type Act = (action: ExplorerStep['action'], detail?: string) => Promise<void>
export async function exercise(
  page: Page,
  p: CitizenPersona,
  interactive: boolean,
  focus: string,
  act: Act,
) {
  const pause = Math.min(320, 45 + p.patienceSeconds * 5)
  await page.waitForTimeout(pause)
  await act('wait', pause + 'ms')
  if (p.device === 'ios' || p.device === 'android' || p.big5.extraversion > 50) {
    const dy = p.patienceSeconds < 12 ? 500 : 260
    await page.mouse.wheel(0, dy)
    await act('scroll', String(dy) + 'px')
  }
  if (!interactive) return 0
  const box = page
    .locator('input[type="text"]:visible,input[type="search"]:visible,textarea:visible')
    .first()
  if (await box.count()) {
    const privateField = await box.evaluate((el) =>
      /password|passcode|card|payment|token|address|phone|otp|secret|email/i.test(
        [el.id, el.getAttribute('name'), el.getAttribute('autocomplete')].join(' '),
      ),
    )
    if (!privateField && (await box.isEditable())) {
      await box.fill(p.outlier ? '東京都 · Café' : 'Hamomo demo', { timeout: 1200 })
      await act('fill', 'text')
    }
  }
  // Only local, non-submitting disclosure controls and same-page tabs.
  const controls = page.locator(
    'summary:visible, [role="tab"]:visible, a[href^="#"]:visible, button[type="button"][aria-expanded]:visible',
  )
  const words = focus
    .toLowerCase()
    .split(/[\s→,>-]+/)
    .filter(Boolean)
    .slice(0, 8)
  const titles = (await controls.allTextContents()).slice(0, 32).map((s) => s.trim().slice(0, 80))
  const safe = titles
    .map((text, i) => ({ text, i }))
    .filter(
      (item) =>
        item.text &&
        !/delete|remove|save|submit|purchase|pay|cancel|send|buy|sign out|退出|注销|删除|支付|提交|購入|削除|送信/i.test(
          item.text,
        ),
    )
  const choice = safe.find((item) => words.some((w) => item.text.toLowerCase().includes(w))) ?? safe[0]
  if (choice) {
    const control = controls.nth(choice.i)
    if (await control.evaluate((el) => !el.closest('form'))) {
      await control.click({ timeout: 1500 })
      await act('click', choice.text)
      return 1
    }
  }
  return 0
}
