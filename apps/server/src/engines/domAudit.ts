import type { Page } from 'playwright'
// This function runs in a fresh page, with bounded DOM scans and no external imports.
export async function auditDom(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('body *')).slice(0, 2000)
    const overflow = nodes.find(
      (el) =>
        el.getBoundingClientRect().right > root.clientWidth + 2 && el.clientWidth > root.clientWidth,
    )
    const selector =
      overflow?.id && /^[A-Za-z][\w-]{0,49}$/.test(overflow.id)
        ? '#' + overflow.id
        : overflow?.classList[0] && /^[a-zA-Z][\w-]{0,49}$/.test(overflow.classList[0])
          ? '.' + overflow.classList[0]
          : (overflow?.tagName.toLowerCase() ?? 'body')
    const images = Array.from(document.images).slice(0, 400)
    const broken = images.find((img) => img.currentSrc && img.complete && !img.naturalWidth)
    const controls = Array.from(
      document.querySelectorAll('input:not([type="hidden"]),textarea,select,button'),
    ).slice(0, 500)
    const unlabelled =
      images.filter((el) => !el.hasAttribute('alt')).length +
      controls.filter(
        (el) =>
          !el.getAttribute('aria-label') &&
          !el.getAttribute('aria-labelledby') &&
          !el.getAttribute('title') &&
          !el.textContent?.trim() &&
          !(el as HTMLInputElement).labels?.length,
      ).length
    let contrast = 0
    // Consider opaque foreground/background pairs only. Transparent overlays need visual review.
    for (const el of nodes.slice(0, 300)) {
      if (!el.firstChild || el.firstChild.nodeType !== 3 || !el.firstChild.textContent?.trim()) continue
      const style = getComputedStyle(el)
      if (!style.color.startsWith('rgb(') || !style.backgroundColor.startsWith('rgb(')) continue
      const lum = [style.color, style.backgroundColor].map((color) => {
        const v = (color.match(/\d+/g) ?? []).map((token) => {
          const x = Number(token) / 255
          return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
        })
        return (v[0] ?? 0) * 0.2126 + (v[1] ?? 0) * 0.7152 + (v[2] ?? 0) * 0.0722
      })
      const ratio = (Math.max(...lum) + 0.05) / (Math.min(...lum) + 0.05)
      if (ratio < (parseFloat(style.fontSize) >= 24 ? 3 : 4.5)) contrast++
    }
    const navigation = performance.getEntriesByType('navigation')[0] as
      PerformanceNavigationTiming | undefined
    const paints = performance.getEntriesByType('paint')
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
    const ttfb = Math.max(0, (navigation?.responseStart ?? 0) - (navigation?.requestStart ?? 0))
    return {
      selector,
      overflow: root.scrollWidth > root.clientWidth + 1,
      width: root.scrollWidth,
      viewport: root.clientWidth,
      broken: broken?.currentSrc,
      contrast,
      unlabelled,
      density: nodes.length,
      timing: {
        ttfb: Math.round(ttfb),
        dom: Math.round(navigation?.domContentLoadedEventEnd ?? 0),
        lcp: Math.round(
          (window as Window & { __hamomoLcp?: number }).__hamomoLcp ?? paints.at(-1)?.startTime ?? 0,
        ),
        bytes: resources.reduce((s, r) => s + r.transferSize, navigation?.transferSize ?? 0),
        load: Math.round(navigation?.loadEventEnd || performance.now()),
      },
    }
  })
}
export async function screenStats(page: Page) {
  return page.evaluate(() => {
    const img = document.images[0]
    if (!img || !img.naturalWidth || !img.naturalHeight) return
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 48
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(img, 0, 0, 48, 48)
    const data = ctx.getImageData(0, 0, 48, 48).data
    let sum = 0,
      ss = 0,
      edges = 0,
      prev = 0
    for (let i = 0; i < data.length; i += 4) {
      const y = 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!
      sum += y
      ss += y * y
      if (i % 192 !== 0 && Math.abs(prev - y) > 30) edges++
      prev = y
    }
    const n = 2304
    return { contrast: Math.round(Math.sqrt(ss / n - (sum / n) ** 2)), edges }
  })
}
