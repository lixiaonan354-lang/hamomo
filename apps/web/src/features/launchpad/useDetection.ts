import { serviceFetch } from '../../session'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type GrayTestConfig, type Profile } from '@hamomo/shared'
import { fileKeywords, locationKeywords, recommend } from '@hamomo/shared/audience'
import type { Inspection, Material } from './material'
import { apiBase } from '../../api'
import { messageKey } from '../mission/useMissions'
import type { MessageKey } from '../../i18n'

type Input = {
  mode: GrayTestConfig['mode']
  source: string
  address: string
  authorized: boolean
  previewEnabled: boolean
  prior?: { address: string; data: Inspection }
  description: string
  attachments: File[]
  spec: string
  auto: boolean
  profile: Profile
  setProfile: (p: Profile) => void
}

type PageResult = { key: string; pending?: boolean; data?: Inspection; error?: MessageKey }
type FileResult = { input: Material; data?: Inspection; error?: MessageKey }
const isSignals = (a: unknown) =>
  Array.isArray(a) && a.length <= 500 && a.every((s) => typeof s === 'string' && s.length <= 100)

export function sameTarget(a: Profile, b: Profile) {
  return (
    a.category === b.category &&
    a.adaptive === b.adaptive &&
    a.roles.join() === b.roles.join() &&
    a.devices.join() === b.devices.join() &&
    a.minAge === b.minAge &&
    a.maxAge === b.maxAge
  )
}
export function useDetection({
  mode,
  source,
  address,
  authorized,
  previewEnabled,
  prior,
  description,
  attachments,
  spec,
  auto,
  profile,
  setProfile,
}: Input) {
  const [file, setFile] = useState<FileResult>()
  const [page, setPage] = useState<PageResult>()
  const active = useRef<AbortController | undefined>(undefined)
  const [revision, retry] = useState(0)
  const key = [mode, authorized, address].join('|')
  const [cached, setCached] = useState(prior)
  const retrieved = mode === 'url' && address === cached?.address ? cached?.data : undefined
  const current = page?.key === key ? page : retrieved ? { key, data: retrieved } : undefined
  const pendingRead = Boolean(
    previewEnabled && mode === 'url' && authorized && auto && address && !current,
  )
  useEffect(() => {
    if (cached && (mode !== 'url' || address !== cached.address)) setCached(undefined)
  }, [mode, address, cached])
  useEffect(() => {
    setPage(undefined)
    return () => active.current?.abort()
  }, [key])

  const readPage = useCallback(
    async function readPage() {
      if (!address || !previewEnabled) return
      active.current?.abort()
      const controller = new AbortController()
      active.current = controller
      setPage({ key, pending: true })
      try {
        const url = new URL(address)
        url.search = ''
        url.hash = ''
        const response = await serviceFetch(apiBase + '/preview', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url: url.href, authorized }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        })
        const data = await response.json()
        if (controller.signal.aborted) return
        if (!response.ok) {
          const error = messageKey(data.error)
          setPage({
            key,
            error: [
              'previewBusy',
              'blockedTarget',
              'authorization',
              'invalidTarget',
              'proxyFailed',
            ].includes(error)
              ? error
              : 'previewFailed',
          })
        } else if (isSignals(data.primary) && isSignals(data.body)) {
          const signals = { primary: data.primary, body: data.body }
          setPage({ key, data: signals })
          if (mode === 'url') setCached({ address, data: signals })
        } else throw Error()
      } catch {
        if (!controller.signal.aborted) setPage({ key, error: 'previewFailed' })
      }
    },
    [address, authorized, previewEnabled, key, mode],
  )
  useEffect(() => {
    if (!pendingRead) return
    const handle = window.setTimeout(() => void readPage(), 280)
    return () => window.clearTimeout(handle)
  }, [pendingRead, readPage])
  useEffect(() => {
    if (previewEnabled) return
    active.current?.abort()
    setPage((p) => (p?.pending ? undefined : p))
  }, [previewEnabled])

  const input = useMemo<Material | undefined>(() => {
    if (mode === 'api' && spec.trim()) return { kind: 'api', text: spec }
    const file = attachments[0]
    if (mode === 'static' && file && /\.(?:html?|zip)$/i.test(file.name))
      return { kind: /\.zip$/i.test(file.name) ? 'zip' : 'html', file }
  }, [mode, spec, attachments])
  const result = input && file?.input === input ? file : undefined
  useEffect(() => {
    if (!input) {
      setFile(undefined)
      return
    }
    const controller = new AbortController()
    const timeout = window.setTimeout(
      () => {
        void import('./materialRunner')
          .then((m) => m.inspect(input, controller.signal))
          .then((data) => {
            if (!controller.signal.aborted) setFile({ input, data })
          })
          .catch(() => {
            if (!controller.signal.aborted)
              setFile({ input, error: input.kind === 'api' ? 'invalidSpec' : 'invalidUpload' })
          })
      },
      input.kind === 'api' ? 240 : 50,
    )
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [input, revision])

  const pending = Boolean((input && !result) || current?.pending || pendingRead)
  const provided = Boolean(
    address ||
    description.trim() ||
    (mode === 'local' && source.trim()) ||
    (mode === 'static' && attachments.length) ||
    input,
  )
  const suggestion = useMemo(() => {
    const signals =
      mode === 'static' ? attachments.flatMap((x) => fileKeywords(x.name)) : locationKeywords(address)
    if (mode === 'local') signals.push(...fileKeywords(source))
    const data = result?.data ?? current?.data
    return recommend([...signals, ...(data?.body ?? [])], description, data?.primary)
  }, [address, source, mode, attachments, description, result?.data, current?.data])
  const next: Profile = {
    ...profile,
    category: suggestion.category ?? 'general',
    adaptive:
      suggestion.category || (auto && mode === 'url' && authorized && previewEnabled)
        ? true
        : undefined,
    roles: suggestion.roles,
    devices: suggestion.devices,
    minAge: suggestion.minAge,
    maxAge: suggestion.maxAge,
  }
  const detected = auto && !pending && !sameTarget(profile, next) ? next : profile
  useEffect(() => {
    if (detected !== profile) setProfile(detected)
  }, [detected, profile, setProfile])

  const origin: MessageKey | undefined = current?.data
    ? 'sourcePage'
    : mode === 'static' && attachments.length
      ? input?.kind === 'zip'
        ? 'sourceArchive'
        : input?.kind === 'html'
          ? 'sourceHTML'
          : 'sourceImage'
      : mode === 'api' && result?.data
        ? 'sourceSpec'
        : mode === 'local' && (source || address)
          ? 'sourceLocal'
          : address
            ? 'sourceURL'
            : description.trim()
              ? 'sourceDescription'
              : undefined

  return {
    detected,
    cached,
    pending,
    suggestion,
    provided,
    origin,
    endpoints: result?.data?.endpoints,
    error: result?.error,
    pageError: current?.error,
    readPage,
    retry: () => {
      setFile(undefined)
      retry((n) => n + 1)
    },
  }
}
export type Analysis = ReturnType<typeof useDetection>
