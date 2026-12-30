import { serviceFetch } from '../../session'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  advance,
  isTerminal,
  makeReport,
  ReportSnapshotSchema,
  type Submission,
  type ReportSnapshot,
  type StreamEvent,
  type Stage,
  type GrayTestConfig,
} from '@hamomo/shared'
import { usePeopleStore } from '../society/people'
import { apiBase, useBackend } from '../../api'
import { catalog, preference, type MessageKey } from '../../i18n'

export type MissionRow = {
  id: string
  stage: Stage
  createdAt: number
  bugs: number
  observe?: boolean | number | null
  target: string
  scenario?: GrayTestConfig['scenario']
  duration: GrayTestConfig['duration']
}
export function rowOf(s: ReportSnapshot): MissionRow {
  return {
    id: s.id,
    createdAt: s.createdAt,
    stage: s.stage,
    target: s.config.target,
    scenario: s.config.scenario,
    duration: s.config.duration,
    observe: s.config.observe,
    bugs: s.bugs.length,
  }
}
function stored(): ReportSnapshot[] {
  try {
    const records: unknown = JSON.parse(preference('history') ?? '[]')
    if (!Array.isArray(records)) return []
    return records.slice(0, 5).flatMap((row) => {
      const result = ReportSnapshotSchema.safeParse(row)
      return result.success && result.data.id.startsWith('demo-') && isTerminal(result.data.stage)
        ? [result.data]
        : []
    })
  } catch {
    return []
  }
}
export function messageKey(text?: string): MessageKey {
  return text && Object.hasOwn(catalog, text) ? (text as MessageKey) : 'missionError'
}
const serviceLabels = {
  ready: 'serviceReady',
  showcase: 'liveShowcase',
  checking: 'serviceChecking',
  offline: 'serviceOffline',
} as const
export function useMissions() {
  const { connection, retryConnection } = useBackend()
  const people = usePeopleStore(connection)
  const connected = connection === 'ready'
  const [snapshot, setSnapshot] = useState<ReportSnapshot>()
  const [initialReports] = useState(() => (connection === 'showcase' ? stored() : []))
  const localReports = useRef(initialReports)
  const [history, setHistory] = useState<MissionRow[]>(() => initialReports.map(rowOf))
  const [alert, setAlert] = useState<MessageKey>()
  const [sending, setSending] = useState(false)
  const [disconnected, setDisconnected] = useState<string>()
  const [memoryOnly, setMemoryOnly] = useState(false)
  const pending = useRef<AbortController | undefined>(undefined)
  const stopping = useRef<AbortController | undefined>(undefined)
  const opening = useRef<AbortController | undefined>(undefined)
  const mounted = useRef(true)
  const cleanup = useRef<() => void>(() => {})
  const current = useRef<ReportSnapshot | undefined>(undefined)
  const local = useRef<AbortController | undefined>(undefined)
  const update = useCallback((s: ReportSnapshot) => {
    current.current = s
    setSnapshot(s)
    if (isTerminal(s.stage) || s.stage === 'queued') {
      // Local files and private tabs can deny storage. Keep every visible row usable in memory.
      if (s.id.startsWith('demo-')) {
        const reports = [s, ...localReports.current.filter((item) => item.id !== s.id)].slice(0, 5)
        setHistory(reports.map(rowOf))
        if (isTerminal(s.stage)) {
          localReports.current = reports
          setMemoryOnly(!preference('history', JSON.stringify(reports)))
        }
      } else setHistory((rows) => [rowOf(s), ...rows.filter((row) => row.id !== s.id)].slice(0, 30))
    }
  }, [])
  const receive = useCallback(
    (event: StreamEvent) => {
      if (!mounted.current) return
      const next =
        event.type === 'snapshot'
          ? event.snapshot
          : current.current
            ? advance(current.current, event)
            : undefined
      if (next) {
        update(next)
        if (isTerminal(next.stage)) cleanup.current()
      }
    },
    [update],
  )
  const follow = useCallback(
    (id: string) => {
      cleanup.current()
      let closed = false
      const source = new EventSource(apiBase + '/missions/' + encodeURIComponent(id) + '/stream')
      const close = () => {
        closed = true
        source.onmessage = null
        source.onerror = null
        source.close()
      }
      cleanup.current = close
      source.onmessage = (e) => {
        if (closed) return
        try {
          const event = JSON.parse(e.data) as StreamEvent
          if (event.type === 'snapshot') {
            const snapshot = ReportSnapshotSchema.parse(event.snapshot)
            if (snapshot.id !== id) throw Error('wrongMission')
            receive({ type: 'snapshot', snapshot })
          } else if (current.current?.id === id) receive(event)
          setDisconnected(undefined)
        } catch {
          close()
          setDisconnected(id)
        }
      }
      // A lost connection is not a failed job. Native SSE retries while the
      // server keeps the run. A manual reconnect starts with its latest snapshot.
      source.onerror = () => {
        if (!closed) setDisconnected(id)
      }
    },
    [receive],
  )
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      opening.current?.abort()
      stopping.current?.abort()
      pending.current?.abort()
      cleanup.current()
    }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    if (connected)
      void serviceFetch(apiBase + '/missions', { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw Error()
          return res.json()
        })
        .then((rows: MissionRow[]) => {
          if (controller.signal.aborted || current.current || pending.current || opening.current) return
          if (!Array.isArray(rows)) throw Error()
          setHistory(rows)
          const live = rows.find((row) => !isTerminal(row.stage))
          if (live) follow(live.id)
        })
        .catch(() => {
          if (!controller.signal.aborted) setAlert('missionError')
        })
    return () => controller.abort()
  }, [connected, follow])
  function reconnect() {
    if (disconnected) follow(disconnected)
  }
  const active = Boolean(snapshot && !isTerminal(snapshot.stage))
  async function launch(input: Submission) {
    if (
      active ||
      sending ||
      pending.current ||
      (current.current && !isTerminal(current.current.stage))
    ) {
      setAlert('busy')
      return false
    }
    opening.current?.abort()
    stopping.current?.abort()
    const request = new AbortController()
    pending.current = request
    setAlert(undefined)
    setSending(true)
    try {
      if (!connected && connection !== 'showcase') throw Error('serviceOffline')
      if (!connected && input.config.duration !== 'demo') throw Error('liveUnavailable')
      if (!connected) {
        const controller = new AbortController()
        local.current = controller
        const config = {
          ...input.config,
          personalities: Object.keys(people.edits).length ? people.edits : undefined,
          target: input.config.mode === 'static' ? 'prototype' : new URL(input.config.target).origin,
        }
        const id =
          crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
        const s = makeReport(config, 'demo-' + id)
        update(s)
        cleanup.current = () => controller.abort()
        void import('@hamomo/shared/demo')
          .then(({ runDemo }) => {
            controller.signal.throwIfAborted()
            return runDemo(config, receive, controller.signal)
          })
          .catch(() => {
            if (current.current?.id === s.id)
              receive({
                type: 'stage_change',
                stage: controller.signal.aborted ? 'cancelled' : 'failed',
              })
          })
      } else {
        const res = await serviceFetch(apiBase + '/missions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          signal: request.signal,
        })
        const data = await res.json()
        if (request.signal.aborted) return false
        if (!res.ok) throw Error(data.error)
        const report = ReportSnapshotSchema.parse(data)
        update(report)
        follow(report.id)
      }
      return true
    } catch (e) {
      if (connected && !request.signal.aborted && e instanceof TypeError) retryConnection()
      if (!request.signal.aborted) setAlert(messageKey(e instanceof Error ? e.message : undefined))
      return false
    } finally {
      if (pending.current === request) pending.current = undefined
      if (!request.signal.aborted) setSending(false)
    }
  }
  async function open(id: string) {
    if (
      pending.current ||
      (current.current && !isTerminal(current.current.stage) && current.current.id !== id)
    ) {
      setAlert('busy')
      return false
    }
    opening.current?.abort()
    if (current.current?.id === id) {
      reconnect()
      return true
    }
    const saved = localReports.current.find((s) => s.id === id)
    if (saved) {
      update(saved)
      return true
    }
    if (!connected) return false
    const request = new AbortController()
    opening.current = request
    try {
      const response = await serviceFetch(apiBase + '/missions/' + encodeURIComponent(id), {
        signal: request.signal,
      })
      if (!response.ok) throw Error()
      const report = ReportSnapshotSchema.parse(await response.json())
      if (request.signal.aborted || report.id !== id) return false
      cleanup.current()
      setDisconnected(undefined)
      setAlert(undefined)
      update(report)
      if (!isTerminal(report.stage)) follow(report.id)
      return true
    } catch {
      if (!request.signal.aborted) setAlert('missingMission')
      return false
    } finally {
      if (opening.current === request) opening.current = undefined
    }
  }
  async function stop() {
    if (!snapshot || !active) return
    if (snapshot.id.startsWith('demo-')) {
      local.current?.abort()
      return
    }
    if (stopping.current && !stopping.current.signal.aborted) return
    const request = new AbortController()
    stopping.current = request
    try {
      const res = await serviceFetch(
        apiBase + '/missions/' + encodeURIComponent(snapshot.id) + '/cancel',
        {
          method: 'POST',
          signal: request.signal,
        },
      )
      if (!res.ok) throw Error()
      const report = ReportSnapshotSchema.parse(await res.json())
      if (request.signal.aborted || current.current?.id !== report.id) return
      update(report)
      setDisconnected(undefined)
      setAlert(undefined)
      cleanup.current()
    } catch {
      if (!request.signal.aborted) setAlert('missionError')
    } finally {
      if (stopping.current === request) stopping.current = undefined
    }
  }
  return {
    people,
    connected,
    connection,
    serviceLabel: serviceLabels[connection],
    retryConnection,
    snapshot,
    history,
    active,
    launch,
    open,
    stop,
    alert,
    setAlert,
    sending,
    disconnected,
    reconnect,
    memoryOnly,
  }
}
export type MissionState = ReturnType<typeof useMissions>
