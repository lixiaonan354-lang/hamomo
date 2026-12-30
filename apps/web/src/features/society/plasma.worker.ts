import { Plasma, type Sample } from './plasma'

// The render thread receives camera parameters only. It never sees a
// profile, a URL, a report or a canvas owned by the application.
const gas = new Plasma()
self.onmessage = ({
  data,
}: MessageEvent<{ sample: Sample; buffer?: Uint8ClampedArray<ArrayBuffer> }>) => {
  const result = gas.render(data.sample, data.buffer)
  self.postMessage(result, { transfer: [result.buffer] })
}
