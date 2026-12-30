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
    // A same-document Blob points to an embedded parser or galaxy worker, not HTTP.
    const origin = options.offline ? 'null' : new URL(url).origin
    if (req.url().startsWith('blob:' + origin + '/')) return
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

async function starfield() {
  const p = await tab({
    locale: 'zh-CN',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  const el = (selector) => p.locator(selector)
  async function enter() {
    if (p.url() !== url) await p.goto(url)
    await el('.portal-hero .text-action').tap()
    await el('.observatory .stars[data-renderer]').waitFor()
    if ((await el('.observatory .stars').getAttribute('data-renderer')) === 'canvas2d') {
      assert.equal(
        await el('.sky-tools').evaluate((node) => window.getComputedStyle(node).backdropFilter),
        'none',
      )
    }
    await settle(p)
  }
  const find = async (id) => {
    await el('.sky-find').tap()
    await el('.sky-search input').fill(id)
    await el('.sky-search li button').first().tap()
    await el('.star-panel .sky-bio').waitFor()
    assert.ok((await el('.sky-bio').innerText()).includes(id))
  }
  await p.goto(url)
  const heroButtons = el('.portal-hero .portrait button:visible')
  await heroButtons.first().waitFor()
  const portraits = await heroButtons.evaluateAll((buttons) =>
    buttons.map((button) => {
      const rect = button.getBoundingClientRect()
      return Math.min(rect.width, rect.height)
    }),
  )
  assert.ok(portraits.length > 0 && portraits.every((size) => size >= 44))
  await enter()
  const cdp = await p.context().newCDPSession(p)
  const pinch = (type, span) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: span
        ? [
            { id: 1, x: 195 - span, y: 413 },
            { id: 2, x: 195 + span, y: 413 },
          ]
        : [],
    })
  await pinch('Start', 35)
  await pinch('Move', 71)
  await pinch('Move', 117)
  await pinch('End')
  await settle(p)
  const magnification = await el('.sky-home').innerText()
  assert.ok(parseFloat(magnification) > 3)
  assert.ok((await el('.sky-home').getAttribute('aria-label')).includes(magnification))
  assert.equal(await el('.star-panel').count(), 0)
  await el('.sky-home').tap()
  await settle(p)
  const canvas = el('.observatory .stars')
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: x === undefined ? [] : [{ id: 1, x, y }],
    })
  const event = (key) => el('.observatory [data-phenomenon="' + key + '"]').waitFor()
  const clear = () => el('.observatory [data-phenomenon]').waitFor({ state: 'detached' })
  const well = async (x, y) =>
    el('.observatory .lens').evaluate(
      (node, [x, y]) => {
        const tiny = document.createElement('canvas')
        tiny.width = tiny.height = 1
        const ctx = tiny.getContext('2d')
        ctx.drawImage(
          node,
          Math.floor((x * node.width) / node.clientWidth),
          Math.floor((y * node.height) / node.clientHeight),
          1,
          1,
          0,
          0,
          1,
          1,
        )
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
        return a > 235 && r + g + b < 55
      },
      [x, y],
    )
  await touch('Start', 112, 327)
  await event('gravity')
  await settle(p)
  assert.ok(await well(112, 327), 'Lens shadow follows the press')
  await touch('Move', 267, 460)
  await settle(p)
  assert.ok(await well(267, 460), 'Lens moves with a held finger')
  assert.equal(await well(112, 327), false)
  await touch('End')
  await clear()
  assert.equal(await el('.star-panel').count(), 0)
  await touch('Start', 183, 308)
  await touch('Cancel')
  await p.waitForTimeout(510)
  assert.equal(await el('.observatory [data-phenomenon], .star-panel').count(), 0)
  // Repeated travel cannot stop at the old clamp. These are snapshots
  // of the paused projection, so idle animation cannot change the result.
  const views = new Set()
  for (let i = 0; i < 6; i++) {
    await touch('Start', 334, 402)
    await touch('Move', 47, 402)
    await touch('End')
    await settle(p)
    views.add(
      await canvas.evaluate((node) => {
        const mini = document.createElement('canvas')
        mini.width = mini.height = 36
        mini.getContext('2d').drawImage(node, 0, 0, 36, 36)
        return mini.toDataURL()
      }),
    )
  }
  assert.equal(views.size, 6)
  assert.equal(await el('.star-panel').count(), 0)
  await el('.sky-home').tap()
  await settle(p)
  await canvas.tap()
  await el('.sky-bio').waitFor()
  await find('HM-00006')
  const peer = el('[data-peer]').first()
  assert.equal(await el('[data-peer]').count(), 6)
  for (const [width, height] of [
    [568, 320],
    [320, 568],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await settle(p)
    const fits = await el('.star-panel').evaluate((node) => {
      const box = node.getBoundingClientRect()
      return (
        box.left >= 0 &&
        box.right <= window.innerWidth + 1 &&
        box.bottom <= window.innerHeight + 1 &&
        node.scrollWidth <= node.clientWidth + 1 &&
        node.scrollHeight <= node.clientHeight + 1
      )
    })
    assert.ok(fits, 'Complete inspector at ' + width + '×' + height)
  }
  const linked = await peer.getAttribute('data-peer')
  await peer.tap()
  await settle(p)
  assert.ok((await el('.sky-bio').innerText()).includes(linked))
  assert.equal(await el('[data-peer="HM-00006"]').count(), 1)
  await find('HM-00017')
  assert.equal(await el('[data-peer]').count(), 0)
  await event('voyager')
  await find('HM-00001')
  await event('origin')
  await el('.sky-home').tap()
  await el('.sky-zoom-out').tap()
  await el('.sky-zoom-out').tap()
  await el('.sky-zoom-out').tap()
  await event('meteor')
  await el('.sky-secrets').tap()
  await el('.secrets-body').getByText('4 / 4').waitFor()
  await el('[data-egg=voyager]').tap()
  await event('voyager')
  assert.equal(await el('[data-peer]').count(), 0)
  await el('.sky-home').tap()
  await clear()
  await find('HM-10000')
  await el('.sky-edit').tap()
  const text = el('.mind-editor textarea')
  const controls = el('.mind-sliders input')
  await controls.first().waitFor()
  assert.equal(await controls.count(), 9)
  assert.ok(
    await controls.evaluateAll((sliders) =>
      sliders.every((s) => s.getBoundingClientRect().height >= 44),
    ),
  )
  await text.fill('非常细心，内向，最多等五秒。')
  const save = el('.mind-actions .primary')
  assert.equal(await save.isDisabled(), true)
  await el('.analyze-mind').tap()
  await el('.mind-feedback').waitFor()
  assert.equal(await el('.mind-sliders .tuned').count(), 3)
  const openness = controls.first()
  await openness.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const rect = await openness.boundingBox()
  assert.ok(rect)
  // Land above and below the thin visible rail, inside the full touch area.
  await openness.tap({ position: { x: 5, y: 5 } })
  assert.equal(await openness.inputValue(), await openness.getAttribute('min'))
  await openness.tap({ position: { x: rect.width - 5, y: rect.height - 5 } })
  assert.equal(await openness.inputValue(), await openness.getAttribute('max'))
  await save.tap()
  await el('.mind-meta .pill').getByText('手动设定').waitFor()
  await p.reload()
  await enter()
  await find('HM-10000')
  assert.match(await el('.sky-bio').innerText(), /手动设定/)
  await el('.sky-edit').tap()
  assert.equal(await openness.inputValue(), await openness.getAttribute('max'))
  await el('.restore-mind').tap()
  await el('.mind-meta .pill').getByText('原始性格').waitFor()
  await p.keyboard.press('Escape')
  await el('.sky-back').tap()
  await el('.observatory').waitFor({ state: 'detached' })
  await p.goto(url + '#sky')
  await el('.observatory .stars[data-renderer]').waitFor()
  await p.reload()
  await el('.observatory .stars[data-renderer]').waitFor()
  await el('.sky-secrets').tap()
  await el('.secrets-body').getByText('4 / 4').waitFor()
  await p.keyboard.press('Escape')
  // Resume motion explicitly. The handoff to the worker must not put
  // the pointer behind an overlay or keep animating a dismissed effect.
  await el('.sky-pause').tap()
  await touch('Start', 92, 307)
  await event('gravity')
  await touch('Move', 264, 512)
  const layer = el('.observatory .sky-show')
  if (
    await p.evaluate(
      () => !!window.HTMLCanvasElement.prototype.transferControlToOffscreen && !!window.OffscreenCanvas,
    )
  ) {
    await layer.waitFor()
    await p.waitForFunction(() => {
      const surface = document.querySelector('.observatory .sky-show')
      if (!surface) return false
      const box = surface.getBoundingClientRect()
      return (
        box.width > 300 &&
        Math.abs(box.x + box.width / 2 - 264) < 2 &&
        Math.abs(box.y + box.height / 2 - 512) < 2
      )
    })
  }
  await touch('End')
  await clear()
  await layer.waitFor({ state: 'detached' })
  assert.equal(await el('.star-panel').count(), 0)
  await el('.sky-back').tap()
  await el('.observatory').waitFor({ state: 'detached' })
  assert.equal(new URL(p.url()).hash, '#launch')
  await p.close()
  console.log(
    'PASS · Two-finger zoom, star picking, reciprocal and isolated contacts, unbounded travel, a draggable lens and four discoveries, personality save/reload/reset',
  )
}

async function touchCohort() {
  const phone = { width: 390, height: 844 }
  const p = await tab({
    locale: 'zh-CN',
    viewport: phone,
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  await p.goto(url)
  const count = p.locator('.intake-grid .count-field')
  const field = count.locator('[role=spinbutton]')
  const range = count.locator('input[type=range]')
  const ticks = count.locator('.count-presets button')
  const zoom = count.locator('.count-zoom')
  const edit = p.locator('.edit-count')
  await range.waitFor()
  await p.evaluate(() => document.fonts.ready)
  await settle(p)
  const cdp = await p.context().newCDPSession(p)
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: x === undefined ? [] : [{ x, y, force: 0.8, radiusX: 4, radiusY: 4 }],
    })
  const rail = async () => {
    const r = await count.locator('.count-rail').boundingBox()
    return (type, fraction, dy = 0) => touch(type, r.x + r.width * fraction, r.y + r.height / 2 + dy)
  }
  const check = async (n) => {
    await settle(p)
    assert.equal(await field.getAttribute('aria-valuenow'), String(n))
    assert.equal(await range.inputValue(), String(n))
    assert.equal(await edit.locator('strong').innerText(), n.toLocaleString('zh-CN'))
  }
  const box = await range.boundingBox()
  assert.ok(box.height >= 44 && box.y > 0 && box.y + box.height < phone.height)
  assert.ok(box.y < (await p.locator('.campus').boundingBox()).y)
  assert.deepEqual(await ticks.allTextContents(), ['1', '10', '100', '1,000', '5,000', '10,000'])
  let drag = await rail()
  await drag('Start', 0.97)
  await touch('End')
  await check(10000)
  await drag('Start', 1)
  await drag('Move', 0.5)
  await drag('Move', 0)
  await touch('End')
  await check(1)
  await drag('Start', 0)
  for (let n = 2; n <= 7; n++) {
    await drag('Move', (n - 1) / 54)
    await check(n)
    assert.equal(await count.locator('.count-float').textContent(), String(n))
  }
  await touch('End')
  await check(7)
  assert.match(await p.locator('.hero p').innerText(), /7 位/)
  await count.locator('.count-editor button').first().tap()
  await check(6)
  await count.locator('.count-editor button').last().tap()
  await check(7)
  await ticks.nth(3).tap()
  await check(1000)
  await field.fill('2360')
  await field.press('Enter')
  await zoom.tap()
  assert.deepEqual([await range.getAttribute('min'), await range.getAttribute('max')], ['2310', '2410'])
  drag = await rail()
  await drag('Start', 0.5)
  await drag('Move', 0.65)
  await check(2375)
  await drag('Move', 0.47)
  await touch('End')
  await check(2357)
  await drag('Start', 0.47)
  await drag('Move', 0.9)
  await check(2400)
  await touch('Cancel')
  await check(2357)
  await zoom.tap()
  await check(2357)
  drag = await rail()
  await drag('Start', 0.9)
  await drag('Move', 0.9, -36)
  await drag('Move', 0.9, -90)
  await touch('End')
  await check(2357)
  await p.waitForFunction(() => window.scrollY > 0)
  await field.fill('10001')
  assert.ok(await p.locator('.campus').isDisabled())
  assert.ok(await p.locator('.tour-start').isDisabled())
  await p.setViewportSize({ width: 901, height: 900 })
  await p.locator('.studio .count-field').waitFor()
  assert.equal(await field.inputValue(), '10001')
  await p.setViewportSize(phone)
  await p.locator('.showcase .count-field').waitFor()
  assert.equal(await field.inputValue(), '10001')
  await field.press('Escape')
  await check(2357)
  await edit.tap()
  assert.equal(await range.evaluate((el) => document.activeElement === el), true)
  await field.fill('7')
  await field.press('Enter')
  await p.locator('.return-count').tap()
  await check(7)
  const editBox = await edit.boundingBox()
  assert.ok(editBox.y > 0 && editBox.y + editBox.height < phone.height)
  await p.locator('.nav-tabs button').nth(1).tap()
  const footer = p.locator('.star-footer .row').first()
  assert.match(await footer.innerText(), /^7 位/)
  await p.locator('.society .count-presets button').nth(1).tap()
  assert.match(await footer.innerText(), /^10 位/)
  await p.locator('.nav-tabs button').first().tap()
  await check(10)
  // A short, fast swipe must not consume the following tap as a fling stop.
  await ticks.first().tap()
  drag = await rail()
  await drag('Start', 0)
  await drag('Move', 1 / 9)
  await touch('End')
  await check(7)
  await count.locator('.count-editor button').last().tap()
  await check(8)
  await p.close()
  console.log(
    'PASS · Mobile drag, tap after a flick, fine range, cancel, scroll, resize and society sync',
  )
}

async function targeting() {
  const p = await tab({
    locale: 'zh-CN',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await p.goto(url)
  const el = (sel) => p.locator(sel).first()
  const number = el('.intake-grid .count-editor input')
  const info = el('.preview-description input')
  const product = el('.studio .form-grid select')
  const matched = (category) =>
    p.waitForFunction(
      (expected) =>
        document.querySelector('.studio .form-grid select')?.value === 'autoChoice' &&
        document.querySelector('.studio .match-summary')?.dataset.category === expected,
      category,
    )
  await number.fill('２，３５７')
  await number.press('ArrowUp')
  assert.equal(await number.getAttribute('aria-valuenow'), '2358')
  await number.press('ArrowDown')
  await el('.studio input[inputmode=url]').fill('https://neutral.example/?key=checkout')
  await matched('general')
  await info.fill('大学校园课表，学生和教师用手机上课')
  await matched('education')
  await p.getByText(/1,676 .* 2,357/).waitFor()
  assert.equal(await number.getAttribute('aria-valuenow'), '2357')
  await noOverflow(p)
  await product.selectOption('portfolio')
  await info.fill('商城结算')
  assert.equal(await product.inputValue(), 'portfolio')
  await el('.auto-switch').click()
  await matched('shop')
  await info.clear()
  await p.locator('.target-tabs button').nth(2).click()
  await el('textarea.code').fill('GET /courses')
  await el('textarea.code').fill('GET /checkout')
  await matched('shop')
  await p.locator('.target-tabs button').nth(3).click()
  await el('input[type=file]').setInputFiles({
    name: 'test.html',
    mimeType: 'text/html',
    buffer: Buffer.from(
      '<html><title>智慧校园课表</title><script>throw new Error("not executed")</script><img src="https://never-fetch.invalid/image"></html>',
    ),
  })
  await matched('education')
  await number.fill('10001')
  assert.equal(await el('.launch-btn').isDisabled(), true)
  await number.fill('7')
  await el('.studio .subtle').click()
  assert.equal(await el('dialog .count-editor input').getAttribute('aria-valuemax'), '7')
  await noOverflow(p)
  await p.keyboard.press('Escape')
  await el('.campus').click()
  await p.locator('.mission-top .btn.primary').waitFor({ timeout: 24000 })
  await el('.mission-top .btn.primary').click()
  await el('.export-trigger').click()
  const report = JSON.parse(await download(p, 1))
  assert.equal(report.audience.count, 7)
  assert.equal(report.audience.funnel.landing, 7)
  assert.equal(report.mission.scoringBasis, 'scenario')
  await p.keyboard.press('Escape')
  await p.keyboard.press('/')
  await p.waitForFunction(() => document.activeElement?.type === 'search')
  await el('input[type=search]').fill('HM-01234')
  await p.waitForFunction(() => document.querySelectorAll('.citizen-item').length === 1)
  await p.close()
  console.log(
    'PASS · Exact counts, manual overrides, inert previews, sample export and search shortcut',
  )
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
  await el('.observatory .star-panel').waitFor()
  await el('.sky-profile').click()
  await el('.dossier .radar').waitFor()
  await p.keyboard.press('Escape')
  await el('.dossier').waitFor({ state: 'detached' })
  await el('.observatory').waitFor()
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
  await el('.fix-card.expanded .open-voice').first().click()
  await p.waitForFunction(() => document.activeElement?.id.startsWith('voice-'))
  await el('.post:focus .issue-link').click()
  await el('.fix-card.expanded .simulate-toggle[aria-checked=true]').waitFor()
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
  await el('.count-editor input').fill('7')
  await el('.count-editor input').press('Enter')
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
  await el('.export-trigger').tap()
  const tour = JSON.parse(await download(p, 1))
  assert.equal(tour.audience.count, 7)
  await p.keyboard.press('Escape')
  await el('.nav-tabs button').first().tap()
  await el('.count-presets button').last().tap()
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
  await p.locator('.target-tabs button').nth(2).click()
  await p.locator('textarea.code').fill('openapi: 3.0.0\npaths:\n  /cart:\n    get: {}')
  await p.waitForFunction(
    () => document.querySelector('.studio .match-summary')?.dataset.category === 'shop',
  )
  await p.locator('.target-tabs button').first().click()
  await p.locator('.campus').click()
  await p.locator('.preview-stars canvas[data-renderer]').waitFor()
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
  await starfield()
  await touchCohort()
  await Promise.all([campus(), targeting()])
  await Promise.all([checkout(), offline()])
  assert.deepEqual(unexpected, [])
  assert.deepEqual(errors, [])
  console.log('PASS · No API or external requests, browser errors or warnings')
} finally {
  if (errors.length || unexpected.length) console.error({ errors, unexpected })
  await close()
}
