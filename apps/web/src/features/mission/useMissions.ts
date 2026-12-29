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
import { apiBase, useBackend } from '../../api'
import { catalog, preference, type MessageKey } from '../../i18n'

export type MissionRow = {
  id: string
  stage: Stage
  createdAt: number
  bugs: number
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
    bugs: s.bugs.length,
  }
}
function stored(): ReportSnapshot[] {
  try {
    return ReportSnapshotSchema.array()
      .parse(JSON.parse(preference('history') ?? '[]'))
      .slice(0, 5)
  } catch {
    return []
  }
}
export function messageKey(text?: string): MessageKey {
  return text && Object.hasOwn(catalog, text) ? (text as MessageKey) : 'missionError'
}
export function useMissions() {
  const connected = useBackend()
  const [snapshot, setSnapshot] = useState<ReportSnapshot>()
  const [initialReports] = useState(stored)
  const localReports = useRef(initialReports)
  const [history, setHistory] = useState<MissionRow[]>(() => initialReports.map(rowOf))
  const [alert, setAlert] = useState<MessageKey>()
  const [sending, setSending] = useState(false)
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
          preference('history', JSON.stringify(reports))
        }
      } else setHistory((rows) => [rowOf(s), ...rows.filter((row) => row.id !== s.id)].slice(0, 30))
    }
  }, [])
  const receive = useCallback(
    (event: StreamEvent) => {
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
      const source = new EventSource(apiBase + '/missions/' + id + '/stream')
      source.onmessage = (e) => receive(JSON.parse(e.data) as StreamEvent)
      source.onerror = () => {
        if (source.readyState === EventSource.CLOSED) {
          setAlert('missionError')
          if (current.current && !isTerminal(current.current.stage))
            receive({ type: 'stage_change', stage: 'failed' })
        }
      }
      cleanup.current = () => source.close()
    },
    [receive],
  )
  useEffect(() => {
    let valid = true
    if (connected)
      void fetch(apiBase + '/missions')
        .then((res) => res.json())
        .then((rows: MissionRow[]) => {
          if (!valid || current.current) return
          setHistory(rows)
          const live = rows.find((row) => !isTerminal(row.stage))
          if (live) follow(live.id)
        })
        .catch(() => {
          if (valid) setAlert('missionError')
        })
    return () => {
      valid = false
      cleanup.current()
    }
  }, [connected, follow])
  const active = Boolean(snapshot && !isTerminal(snapshot.stage))
  async function launch(input: Submission) {
    if (active || sending) {
      setAlert('busy')
      return false
    }
    setAlert(undefined)
    setSending(true)
    try {
      if (!connected && input.config.duration !== 'demo') throw Error('liveUnavailable')
      if (!connected) {
        const controller = new AbortController()
        local.current = controller
        const config = {
          ...input.config,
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
        const res = await fetch(apiBase + '/missions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        })
        const data = await res.json()
        if (!res.ok) throw Error(data.error)
        const report = ReportSnapshotSchema.parse(data)
        update(report)
        follow(report.id)
      }
      return true
    } catch (e) {
      setAlert(messageKey(e instanceof Error ? e.message : undefined))
      return false
    } finally {
      setSending(false)
    }
  }
  async function open(id: string) {
    if (active && current.current?.id !== id) {
      setAlert('busy')
      return false
    }
    if (current.current?.id === id) return true
    const saved = localReports.current.find((s) => s.id === id)
    if (saved) {
      update(saved)
      return true
    }
    if (!connected) return false
    try {
      const response = await fetch(apiBase + '/missions/' + id)
      if (!response.ok) throw Error()
      const report = ReportSnapshotSchema.parse(await response.json())
      update(report)
      if (!isTerminal(report.stage)) follow(report.id)
      return true
    } catch {
      setAlert('missingMission')
      return false
    }
  }
  async function stop() {
    if (!snapshot || !active) return
    if (snapshot.id.startsWith('demo-')) {
      local.current?.abort()
      return
    }
    try {
      const res = await fetch(apiBase + '/missions/' + snapshot.id + '/cancel', { method: 'POST' })
      if (!res.ok) throw Error()
      update(ReportSnapshotSchema.parse(await res.json()))
      cleanup.current()
    } catch {
      setAlert('missionError')
    }
  }
  return { connected, snapshot, history, active, launch, open, stop, alert, setAlert, sending }
}
export type MissionState = ReturnType<typeof useMissions>
