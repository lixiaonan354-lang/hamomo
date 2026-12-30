import { readFile, readdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { availableParallelism, arch, platform } from 'node:os'
import assert from 'node:assert/strict'
import { generateCitizens, align, scenarioConfig, rankAudience, ProfileSchema } from '@hamomo/shared'
import { openShowcase } from './browser.mjs'
import { localLoad } from './local-load.mjs'

const round = (n) => Number(n.toFixed(2))
const quantile = (values, p) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * p) - 1]
function time(fn) {
  const data = []
  let value
  for (let n = 0; n <= 20; n++) {
    const start = performance.now()
    value = fn()
    data.push(performance.now() - start)
  }
  const first = data.shift()
  return {
    firstMs: round(first),
    medianMs: round(quantile(data, 0.5)),
    p95Ms: round(quantile(data, 0.95)),
    value,
  }
}
const { value: pool, ...generation } = time(() => generateCitizens())
const profile = scenarioConfig('campus').profile
const { value: chosen, ...alignment } = time(() => align(profile, pool))
assert.equal(chosen.societyCohort.length, 10000)
// The Society directory used to call align() on each count edit. Measure
// the list operation separately from DOM, Canvas, filtering and first ranking.
function resizeAudience() {
  const profile = ProfileSchema.parse({ category: 'education' })
  const ranked = rankAudience(profile, pool)
  const times = []
  let sizeSum = 0
  for (let j = -4; j < 120; j++) {
    const size = 1000 + (((j + 4) * 719) % 9001)
    const begin = performance.now()
    const selected = ranked.slice(0, size)
    const elapsed = performance.now() - begin
    assert.equal(selected.length, size)
    sizeSum += selected.length
    if (j >= 0) times.push(elapsed)
  }
  return {
    samples: times.length,
    medianUs: round(1000 * quantile(times, 0.5)),
    p95Us: round(1000 * quantile(times, 0.95)),
    sizeSum,
  }
}
const resize = resizeAudience()
async function measureBundle() {
  const directory = 'apps/web/dist/'
  const files = await readdir(directory + 'assets/')
  const html = await readFile(directory + 'index.html', 'utf8')
  let js = 0,
    css = 0,
    initialJS = 0,
    initialCSS = 0,
    imagesAndFont = 0
  for (const file of files) {
    let data = await readFile(directory + 'assets/' + file)
    if (file.endsWith('.js') || file.endsWith('.css')) {
      const size = gzipSync(data).length
      if (file.endsWith('.js')) {
        js += size
        if (html.includes(file)) initialJS += size
      } else {
        css += size
        if (html.includes(file)) initialCSS += size
      }
    } else imagesAndFont += data.length
  }
  return { initialJS, initialCSS, allJS: js, allCSS: css, imagesAndFont }
}

const { browser, url, close } = await openShowcase()
const run = async (page, selector) => {
  await page.locator(selector).waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(570)
  return page.evaluate(async (selector) => {
    const canvas = document.querySelector(selector)
    const buttons = canvas.closest('.observatory') ? [] : document.querySelectorAll('.star-tabs button')
    const stamps = []
    const costs = []
    const ts = () => performance.now()
    const raf = window.requestAnimationFrame
    let draws = 0,
      slot = -1
    const restore = []
    function count(prototype, name) {
      const original = prototype[name]
      prototype[name] = function (...args) {
        if (this.canvas === canvas && (name !== 'drawArrays' || args[0] === this.POINTS)) draws++
        return original.apply(this, args)
      }
      restore.push(() => {
        prototype[name] = original
      })
    }
    count(window.CanvasRenderingContext2D.prototype, 'putImageData')
    count(window.CanvasRenderingContext2D.prototype, 'clearRect')
    if (window.WebGL2RenderingContext) count(window.WebGL2RenderingContext.prototype, 'drawArrays')
    // Count the time inside callbacks which actually draw, excluding the probe.
    window.requestAnimationFrame = (fn) =>
      raf((t) => {
        const before = ts(),
          prior = draws
        fn(t)
        if (draws > prior) costs.push(ts() - before)
      })
    await new Promise((resolve) => {
      function sample(t) {
        stamps.push(t)
        const seconds = (t - stamps[0]) / 1000
        if (seconds >= 4) {
          resolve()
          return
        }
        if (buttons.length && slot !== Math.floor(seconds)) {
          slot = Math.floor(seconds)
          buttons[[1, 2, 3, 0][slot]].click()
        }
        raf(sample)
      }
      raf(sample)
    })
    window.requestAnimationFrame = raf
    for (const reset of restore) reset()
    const duration = (stamps.at(-1) - stamps[0]) / 1000
    const intervals = stamps.slice(1).map((t, i) => t - stamps[i])
    const p95 = (values) => values.sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1]
    const fmt = (n) => Number(n.toFixed(2))
    return {
      renderer: canvas.dataset.renderer ?? 'canvas2d',
      buffer: [canvas.width, canvas.height],
      seconds: fmt(duration),
      fps: fmt(intervals.length / duration),
      p95Ms: fmt(p95(intervals)),
      late: intervals.filter((v) => v > 22).length,
      draws,
      paintP95Ms: fmt(p95(costs) ?? 0),
    }
  }, selector)
}
try {
  const environment = {
    node: process.version,
    chromium: browser.version(),
    os: platform() + ' ' + arch(),
    parallelism: availableParallelism(),
  }
  console.log(
    JSON.stringify({ environment, generation, alignment, resize, bytes: await measureBundle() }),
  )
  for (const [width, height, dpr] of [
    [1380, 930, 1],
    [1380, 930, 2],
    [390, 836, 3],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      locale: 'zh-CN',
    })
    await page.goto(url)
    const wave = await run(page, '.wave')
    await page.locator('.nav-tabs button').nth(1).click()
    const galaxy = await run(page, '.cosmos canvas.stars')
    assert.ok(galaxy.draws > 0 && wave.draws > 0)
    await page.locator('.star-expand').click()
    const panorama = await run(page, '.observatory canvas.stars')
    await page.locator('.sky-find').click()
    await page.locator('.sky-search input').fill('HM-00006')
    await page.locator('.sky-search li button').first().click()
    await page.locator('.star-panel').waitFor()
    const beams = await run(page, '.observatory canvas.lens')
    assert.ok(panorama.draws > 0 && beams.draws > 0)
    console.log(JSON.stringify({ width, height, dpr, wave, galaxy, panorama, beams }))
    await page.locator('.sky-back').click()
    if (width === 1380 && dpr === 1) {
      await page.locator('.nav-tabs button').first().click()
      await page.locator('.campus').click()
      const chart = await run(page, '.plot canvas')
      assert.ok(chart.draws > 0)
      console.log(JSON.stringify({ width, height, dpr, chart }))
      await page.locator('.mission-top .btn.primary').waitFor()
    }
    await page.close()
  }
} finally {
  await close()
}
if (process.argv.includes('--load')) console.log(JSON.stringify({ local: await localLoad() }))
