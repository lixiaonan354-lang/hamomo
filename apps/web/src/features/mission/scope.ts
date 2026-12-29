import type { LoadMetrics } from '@hamomo/shared'
import { observeCanvas } from '../../design/motion'

export const series = ['qps', 'p95Ms', 'throughputKBps', 'errorRate'] as const
export type Series = (typeof series)[number]
export const colors = {
  qps: '#53dab7',
  p95Ms: '#b89dff',
  throughputKBps: '#67bfff',
  errorRate: '#ff858e',
}

type Knot = { second: number; x: number; values: number[] }
export function trace(metrics: LoadMetrics[]): Knot[] {
  const limits = series.map((k) =>
    Math.max(k === 'errorRate' ? 0.1 : 1, ...metrics.map((row) => row[k])),
  )
  return metrics.map((row, index) => ({
    second: row.second,
    x: index / Math.max(1, metrics.length - 1),
    values: series.map((k, j) => row[k] / limits[j]!),
  }))
}
// Match samples by second instead of index when the rolling window moves.
// A new sample grows from the previous endpoint. Values in the legend are raw.
export function tracks(from: Knot[], to: Knot[]) {
  const lookup = new Map(from.map((k) => [k.second, k]))
  return to.map((k) => lookup.get(k.second) ?? from.at(-1) ?? k)
}
export function scope(canvas: HTMLCanvasElement, calm: boolean) {
  const ctx = canvas.getContext('2d')!
  let w = 0,
    h = 0,
    visible = false,
    frame = 0,
    start = 0
  let before: Knot[] = [],
    next: Knot[] = [],
    drawn: Knot[] = []
  let samples: LoadMetrics[] | undefined,
    selected = 0,
    hidden: Series[] = []
  let gradients: CanvasGradient[] = []
  function paint(time: number) {
    if (!visible || !w || !h || !next.length) return
    const fraction = calm ? 1 : Math.min(1, Math.max(0, (time - start) / 220))
    const f = 1 - (1 - fraction) ** 3
    const span = w - 20,
      base = h - 13,
      range = base - 14
    for (let i = 0; i < next.length; i++) {
      const a = before[i]!,
        b = next[i]!,
        point = drawn[i]!
      point.x = a.x + (b.x - a.x) * f
      for (let j = 0; j < series.length; j++)
        point.values[j] = a.values[j]! + (b.values[j]! - a.values[j]!) * f
    }
    const x = (i: number) => 10 + drawn[i]!.x * span
    const y = (i: number, j: number) => base - drawn[i]!.values[j]! * range
    ctx.clearRect(0, 0, w, h)
    ctx.setLineDash([3, 4])
    ctx.lineWidth = 1
    ctx.strokeStyle = '#ffffff1c'
    ctx.beginPath()
    for (let i = 0; i <= 4; i++) {
      const line = base - (i * range) / 4
      ctx.moveTo(0, line)
      ctx.lineTo(w, line)
    }
    ctx.stroke()
    const cursor = x(selected)
    ctx.strokeStyle = '#ffffff69'
    ctx.beginPath()
    ctx.moveTo(cursor, 4)
    ctx.lineTo(cursor, base + 5)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    for (const [j, key] of series.entries()) {
      if (hidden.includes(key)) continue
      const color = colors[key]
      const line = new Path2D()
      line.moveTo(x(0), y(0, j))
      for (let i = 1; i < drawn.length; i++) {
        const middle = (x(i - 1) + x(i)) / 2
        line.bezierCurveTo(middle, y(i - 1, j), middle, y(i, j), x(i), y(i, j))
      }
      const area = new Path2D(line)
      area.lineTo(x(drawn.length - 1), base)
      area.lineTo(x(0), base)
      area.closePath()
      ctx.fillStyle = gradients[j]!
      ctx.fill(area)
      ctx.strokeStyle = color + '18'
      ctx.lineWidth = 6
      ctx.stroke(line)
      ctx.strokeStyle = color
      ctx.lineWidth = 2.1
      ctx.stroke(line)
    }
    for (const [j, key] of series.entries()) {
      if (hidden.includes(key)) continue
      const cy = y(selected, j),
        color = colors[key]
      ctx.fillStyle = color + '33'
      ctx.beginPath()
      ctx.arc(cursor, cy, 7 + 2 * (1 - f), 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = color
      ctx.strokeStyle = '#17162b'
      ctx.lineWidth = 1.35
      ctx.beginPath()
      ctx.arc(cursor, cy, 3.9, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    if (fraction < 1) frame = requestAnimationFrame(paint)
  }
  function request() {
    cancelAnimationFrame(frame)
    if (visible) frame = requestAnimationFrame(paint)
  }
  const observer = new ResizeObserver(() => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    gradients = series.map((k) => {
      const fill = ctx.createLinearGradient(0, 5, 0, h)
      fill.addColorStop(0, colors[k] + '34')
      fill.addColorStop(1, colors[k] + '00')
      return fill
    })
    request()
  })
  observer.observe(canvas)
  const disconnect = observeCanvas(canvas, (v) => {
    visible = v
    request()
  })
  return {
    update(rows: LoadMetrics[], position: number, disabled: Series[]) {
      if (rows !== samples) {
        const target = trace(rows)
        before = tracks(drawn, target)
        next = target
        drawn = target.map((p) => ({ ...p, values: p.values.slice() }))
        start = samples ? performance.now() : -1000
        samples = rows
      }
      selected = position
      hidden = disabled
      request()
    },
    dispose() {
      disconnect()
      observer.disconnect()
      cancelAnimationFrame(frame)
    },
  }
}
