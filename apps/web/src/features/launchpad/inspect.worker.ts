import '../../noEval'
import { inspectMaterial, type Material } from './material'

self.onmessage = async ({ data }: MessageEvent<Material>) => {
  try {
    self.postMessage(await inspectMaterial(data))
  } catch {
    self.postMessage(null)
  }
}
