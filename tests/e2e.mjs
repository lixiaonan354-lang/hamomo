import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { openShowcase } from './browser.mjs'

const { browser, url, close } = await openShowcase()
const errors = [],
  unexpected = []
async function tab(options = {}) {
  const p = await browser.newPage({
    locale: 'en-US',
    viewport: { width: 1380, height: 900 },
    ...options,
  })
  p.setDefaultTimeout(9000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (msg) => {
    if (['warning', 'error'].includes(msg.type())) errors.push(msg.text().slice(0, 300))
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(String(r.status()) + ' ' + r.url().slice(0, 180))
  })
  p.on('request', (req) => {
    if (options.offline || !req.url().startsWith(url) || new URL(req.url()).pathname.includes('/api/'))
      unexpected.push(req.url().slice(0, 120))
  })
  return p
}
async function noOverflow(p) {
  await p.evaluate(() => document.fonts.ready)
  const problem = await p.evaluate(() => {
    const root = document.documentElement
    const clipped = [
      ...document.querySelectorAll(
        'button,.pill,.tab-label,.guide,.series b,.page-head,.star-label,.live-position .row,.status-pill,h1,h2',
      ),
    ].filter((el) => {
      const b = el.getBoundingClientRect()
      return (
        b.width > 0 &&
        el.clientWidth > 0 &&
        (el.scrollWidth > el.clientWidth + 3 || el.scrollHeight > el.clientHeight + 3) &&
        !el.classList.contains('scenario')
      )
    })
    return {
      width: root.clientWidth,
      overflow: root.scrollWidth - root.clientWidth,
      clipped: clipped.map((el) => [el.className, el.textContent.slice(0, 40)]),
    }
  })
  assert.ok(problem.overflow < 2 && problem.clipped.length === 0, JSON.stringify(problem))
}
async function download(page, n) {
  const waiting = page.waitForEvent('download')
  await page.locator('.export-formats button').nth(n).click()
  const d = await waiting
  assert.match(d.suggestedFilename(), n === 0 ? /\.md$/ : /\.json$/)
  return readFile(await d.path(), 'utf8')
}
const settle = (p) =>
  p.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )

async function checkLaunchpadCopy(p) {
  for (const locale of ['zh-CN', 'ja-JP', 'en-US']) {
    await p.locator('.tools select').selectOption(locale)
    for (const width of [320, 390, 680, 681, 759, 760, 1380]) {
      await p.setViewportSize({ width, height: 900 })
      const copy = await p.locator('.hero p').evaluate(async (el) => {
        await document.fonts.ready
        const lineHeight = parseFloat(window.getComputedStyle(el).lineHeight)
        const lines = Math.round(el.getBoundingClientRect().height / lineHeight)
        const text = document.createRange()
        text.selectNodeContents(el)
        const rects = Array.from(text.getClientRects())
        const overlap = Array.from(document.querySelectorAll('.hero-art .avatar')).some((face) => {
          const f = face.getBoundingClientRect()
          return (
            f.width > 0 &&
            rects.some(
              (r) => r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top,
            )
          )
        })
        return { lines, phrases: el.innerText.split('\n').length, overlap }
      })
      const count = width <= 759 ? 2 : 1
      assert.deepEqual(copy, { lines: count, phrases: count, overlap: false }, locale + ' at ' + width)
    }
  }
}

async function campus() {
  const p = await tab({ permissions: ['clipboard-read', 'clipboard-write'] })
  const el = (sel) => p.locator(sel)
  await p.goto(url)
  await el('.campus').waitFor()
  assert.equal(await el('.brand img').evaluate((i) => i.naturalWidth > 0), true)
  assert.equal(await el('.scenario').count(), 2)
  await noOverflow(p)
  await checkLaunchpadCopy(p)
  await p.setViewportSize({ width: 320, height: 790 })
  await el('.tools select').selectOption('ja-JP')
  await el('.tools button').last().click()
  await el('.appearance').waitFor()
  await noOverflow(p)
  assert.equal(await el('input[type=password]').count(), 0)
  await p.keyboard.press('Escape')
  await el('.studio .text-action').first().click()
  await el('dialog.drawer').waitFor()
  assert.equal(await el('textarea.secret').count(), 0)
  await p.keyboard.press('Escape')
  await el('.tools select').selectOption('en-US')
  await p.setViewportSize({ width: 1380, height: 900 })
  await p.keyboard.press('Shift+?')
  await el('.keyboard-list').waitFor()
  await p.keyboard.press('Escape')
  await p.keyboard.press('t')
  assert.equal(await el('html').getAttribute('data-theme'), 'dark')
  await p.keyboard.press('2')
  const canvas = el('.cosmos canvas[data-renderer]')
  await canvas.waitFor()
  assert.match(await el('.star-footer').innerText(), /10,000/)
  for (const [n, count] of [
    [1, 6],
    [2, 5],
    [3, 0],
    [0, 0],
  ]) {
    await el('.star-tabs button').nth(n).click()
    assert.equal(await el('.star-label').count(), count)
  }
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await settle(p)
  await canvas.hover()
  await el('.star-tip').waitFor()
  await canvas.click()
  await el('.dossier .radar').waitFor()
  await p.keyboard.press('Escape')
  assert.equal(await el('dialog').count(), 0)
  await p.getByRole('searchbox').fill('HM-03000')
  await p.keyboard.press('1')
  assert.equal(new URL(p.url()).hash, '#society')
  await p.keyboard.press('Backspace')
  assert.equal(await el('.citizen-item').count(), 1)
  await el('.citizen-item').click()
  await p.getByText('HM-03000').waitFor()
  await p.keyboard.press('Escape')
  await p.getByRole('searchbox').fill('')
  await el('.star-expand').click()
  await el('.observatory .cosmos canvas[data-renderer]').waitFor()
  await p.keyboard.press('Escape')
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  await p.keyboard.press('1')
  await el('.campus').click()
  await el('.preview-stars canvas[data-renderer]').waitFor()
  assert.match(await el('.mission-top').innerText(), /10,000/)
  await el('.live-position .status-pill.active').waitFor()
  await el('.filmstrip .explorer').first().waitFor()
  await el('.plot canvas').waitFor()
  await p.waitForFunction(() => document.querySelector('.plot input')?.max === '19')
  const slider = el('.plot input')
  await slider.focus()
  await slider.press('Home')
  assert.equal(await slider.getAttribute('aria-valuetext'), '1s')
  await el('.series button').first().click()
  assert.equal(await el('.series button').first().getAttribute('aria-pressed'), 'false')
  await p.setViewportSize({ width: 320, height: 790 })
  await el('.mission-post').waitFor({ timeout: 16000 })
  await noOverflow(p)
  await p.setViewportSize({ width: 1380, height: 900 })
  await el('.mission-top .btn.primary').waitFor({ timeout: 16000 })
  assert.equal(await el('.findings details').count(), 4)
  assert.equal(await el('.filmstrip .explorer').count(), 8)
  await noOverflow(p)
  await el('.mission-post').click()
  await el('.discussion .post').first().waitFor()
  const quote = el('.post p').first()
  const english = await quote.innerText()
  await el('.translate select').selectOption('ja-JP')
  assert.notEqual(await quote.innerText(), english)
  await el('.post-author').first().click()
  await el('.dossier .radar').waitFor()
  assert.ok((await el('.dossier').innerText()).includes('HM-'))
  await p.keyboard.press('Escape')
  await el('.issue-link').first().click()
  await el('.fix-card.expanded').waitFor()
  assert.equal(await el('.fix-card.expanded').getAttribute('id'), 'fix-QA-01')
  await el('.fix-card.expanded .copy-control').first().click()
  await p.waitForFunction(async () => /max-inline-size/.test(await navigator.clipboard.readText()))
  await el('.fix-card.expanded .simulate-toggle').click()
  await el('.simulator button').first().click()
  const score = async () =>
    Number((await el('.gauge-reading strong').getAttribute('aria-label')).match(/\d+$/)?.[0])
  const initial = await score()
  await el('.quick-wins').click()
  assert.ok((await score()) > initial)
  await el('.verdict-actions .tabs button').last().click()
  await el('.tools select').selectOption('zh-CN')
  assert.equal(await el('html').getAttribute('lang'), 'zh-CN')
  await el('.export-trigger').click()
  await el('.export-panel .tabs button').last().click()
  const md = await download(p, 0)
  const json = JSON.parse(await download(p, 1))
  assert.match(md, /QA-01/)
  assert.equal(json.language, 'ja-JP')
  assert.equal(json.mission.sensitivity, 'strict')
  assert.equal(json.audience.count, 10000)
  assert.equal(json.load.ticks, 20)
  assert.equal(json.findings.length, 4)
  assert.ok(json.fixes.some((f) => f.selected && f.code))
  assert.equal(json.quotes.length, 5)
  assert.doesNotMatch(md + JSON.stringify(json), /\/artifacts\/|Authorization:|api[_-]?key=/i)
  await el('.export-formats button').nth(2).click()
  await el('.print-page[lang="ja-JP"]').waitFor()
  assert.equal(await el('.print-traces figure').count(), 4)
  assert.equal(await el('.print-bar').count(), 5)
  const pdf = await p.pdf({ format: 'A4', printBackground: true })
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF')
  await p.keyboard.press('Escape')
  await el('.verdict-workspace').waitFor()
  for (const [width, locale] of [
    [1440, 'en-US'],
    [990, 'ja-JP'],
    [768, 'zh-CN'],
    [390, 'en-US'],
    [360, 'ja-JP'],
    [320, 'zh-CN'],
  ]) {
    await p.setViewportSize({ width, height: 880 })
    await el('.tools select').selectOption(locale)
    await settle(p)
    await noOverflow(p)
  }
  await p.reload()
  await el('.shortcut-hint').waitFor()
  await p.keyboard.press('h')
  await el('.history-row').first().click()
  await el('.mission-top .btn.primary').waitFor()
  await p.close()
  console.log(
    'PASS · Subpath, starfield, dossier, 10,000-person run, samples, discussion, linked patch, simulation, three languages, exports and reload',
  )
}

async function checkout() {
  const p = await tab({
    locale: 'ja-JP',
    viewport: { width: 375, height: 825 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const el = (s) => p.locator(s)
  await p.goto(url)
  await el('.tour-start').waitFor()
  await noOverflow(p)
  await el('.tour-start').tap()
  await el('.star-card[data-spotlight]').waitFor()
  await el('.guide-next').tap()
  await el('.preview-stars[data-spotlight]').waitFor()
  await el('.explorers[data-spotlight]').waitFor()
  await el('.telemetry[data-spotlight]').waitFor()
  await settle(p)
  const plot = await el('.plot canvas').boundingBox()
  assert.ok(plot.y > 0 && plot.y + plot.height < (await el('.guide').boundingBox()).y)
  await el('.mission-post[data-spotlight]').waitFor()
  await el('.guide-next').tap()
  await el('.thread[data-spotlight]').waitFor()
  await el('.guide-next').tap()
  await el('.simulator[data-spotlight]').waitFor()
  await el('.quick-wins').tap()
  await el('.guide-next').tap()
  assert.equal(await el('.guide').count(), 0)
  await el('.nav-tabs button').first().tap()
  await el('.checkout').tap()
  await el('.mission-top .btn.primary').waitFor({ timeout: 24000 })
  assert.match(await el('.mission-top').innerText(), /決済フロー/)
  await el('.mission-top .btn.primary').tap()
  await el('.export-trigger').tap()
  const json = JSON.parse(await download(p, 1))
  assert.ok(json.findings.some((f) => f.selector === '.cart-summary'))
  assert.equal(json.load.errorRate, 0.09)
  await p.close()
  console.log('PASS · Mobile, reduced motion, four-step guided tour and independent checkout scenario')
}
async function offline() {
  const p = await tab({ locale: 'zh-CN', offline: true })
  await p.setContent(await readFile('dist/Hamomo.html', 'utf8'))
  await p.locator('.campus').click()
  await p.locator('.preview-stars canvas').waitFor()
  await p.locator('.mission-top .btn.primary').waitFor({ timeout: 24000 })
  await p.locator('.mission-post').click()
  await p.locator('.issue-link').first().click()
  await p.locator('.quick-wins').click()
  await p.locator('.export-trigger').click()
  const report = JSON.parse(await download(p, 1))
  assert.equal(report.language, 'zh-CN')
  assert.equal(report.audience.count, 10000)
  await p.close()
  console.log('PASS · Standalone HTML, networking disabled, no external files, Chinese report')
}
try {
  await campus()
  await Promise.all([checkout(), offline()])
  assert.deepEqual(unexpected, [])
  assert.deepEqual(errors, [])
  console.log('PASS · No API or external requests, browser errors or warnings')
} finally {
  if (errors.length || unexpected.length) console.error({ errors, unexpected })
  await close()
}
