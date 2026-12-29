import InspectionWorker from './inspect.worker?worker&inline'
import type { Material, Inspection } from './material'

export async function inspect(input: Material, signal: AbortSignal): Promise<Inspection> {
  signal.throwIfAborted()
  if (typeof Worker === 'undefined') {
    const { inspectMaterial } = await import('./material')
    signal.throwIfAborted()
    return inspectMaterial(input)
  }
  const worker = new InspectionWorker()
  return new Promise((resolve, reject) => {
    const finish = (result?: Inspection) => {
      signal.removeEventListener('abort', abort)
      window.clearTimeout(timeout)
      worker.terminate()
      if (result) resolve(result)
      else reject(Error('invalidMaterial'))
    }
    const abort = () => finish()
    const timeout = window.setTimeout(abort, 8000)
    signal.addEventListener('abort', abort, { once: true })
    worker.onerror = (event) => {
      event.preventDefault()
      abort()
    }
    worker.onmessage = ({ data }: MessageEvent<Inspection | null>) => finish(data ?? undefined)
    try {
      worker.postMessage(input)
    } catch {
      abort()
    }
  })
}
