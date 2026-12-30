import { scrub } from '../engines/evidence'
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import {
  advance,
  cleanUrl,
  alignTest,
  isTerminal,
  makeReport,
  runDemo,
  type Emit,
  type Submission,
  type ReportSnapshot,
  type MissionEvent,
  type Alignment,
} from '@hamomo/shared'
import { MissionStore } from '../db/missions'
import { readEdits } from '../db/personalities'
import { Rejected, validateSubmission, type Validated } from '../security/targetGuard'

export type Job = {
  input: Submission
  validated: Validated
  alignment: Alignment
  emit: Emit
  signal: AbortSignal
  report: () => ReportSnapshot
  artifact: (jpeg: Buffer) => string | undefined
}
export type Runner = (job: Job) => Promise<void>
interface Active {
  controller: AbortController
  snapshot: ReportSnapshot
  listeners: Set<Emit>
  done: Promise<void>
}
export class MissionService {
  private readonly store: MissionStore
  private active = new Map<string, Active>()
  private starting = 0
  private closing = false
  constructor(
    private readonly db: DatabaseSync,
    private readonly runner?: Runner,
    private readonly demoMs = 15000,
  ) {
    this.store = new MissionStore(db)
  }
  artifact(id: string, token: string) {
    return this.store.artifact(id, token)
  }
  list() {
    return this.store.list()
  }
  get(id: string) {
    return this.active.get(id)?.snapshot ?? this.store.read(id)
  }
  subscribe(id: string, listener: Emit) {
    const active = this.active.get(id)
    active?.listeners.add(listener)
    return () => active?.listeners.delete(listener)
  }
  async start(input: Submission) {
    if (this.closing || this.starting + this.active.size >= 3) throw new Rejected('busy')
    if (
      input.config.duration !== 'demo' &&
      (this.starting > 0 ||
        [...this.active.values()].some((a) => a.snapshot.config.duration !== 'demo'))
    )
      throw new Rejected('busy')
    this.starting++
    try {
      const validated = await validateSubmission(input)
      if (this.closing) throw new Rejected('busy')
      const config = { ...input.config }
      // Settings come exclusively from this workspace, never a client-supplied snapshot.
      delete config.personalities
      const edits = readEdits(this.db)
      if (Object.keys(edits).length) config.personalities = edits
      if (config.mode === 'static') config.target = 'prototype'
      else {
        config.target = scrub(input, cleanUrl(config.target))
      }
      const id = randomUUID()
      const snapshot = makeReport(config, id)
      const active: Active = {
        controller: new AbortController(),
        snapshot,
        listeners: new Set(),
        done: Promise.resolve(),
      }
      this.store.put(snapshot)
      this.active.set(id, active)
      active.done = this.run(input, validated, active).finally(() => {
        this.active.delete(id)
        this.store.trim()
      })
      return snapshot
    } finally {
      this.starting--
    }
  }
  private async run(input: Submission, validated: Validated, active: Active) {
    const signal = active.controller.signal
    let savedAt = Date.now()
    const emit = (event: MissionEvent) => {
      if (isTerminal(active.snapshot.stage)) return
      active.snapshot = advance(active.snapshot, event)
      if (event.type === 'stage_change' || event.type === 'completed' || Date.now() - savedAt >= 1000) {
        this.store.put(active.snapshot)
        savedAt = Date.now()
      }
      for (const listener of active.listeners) listener(event)
    }
    try {
      if (input.config.duration === 'demo')
        await runDemo(active.snapshot.config, emit, signal, this.demoMs)
      else {
        emit({ type: 'stage_change', stage: 'aligning_crowd' })
        const alignment = alignTest(active.snapshot.config)
        if (!this.runner) throw new Rejected('liveUnavailable')
        await this.runner({
          input,
          validated,
          alignment,
          emit,
          signal,
          report: () => active.snapshot,
          artifact: (bytes) => this.store.saveArtifact(active.snapshot.id, randomUUID(), bytes),
        })
        if (!isTerminal(active.snapshot.stage)) throw Error('incomplete')
      }
    } catch (error) {
      if (!signal.aborted)
        emit({ type: 'notice', code: error instanceof Rejected ? error.message : 'missionError' })
      emit({ type: 'stage_change', stage: signal.aborted ? 'cancelled' : 'failed' })
    }
  }
  async cancel(id: string) {
    const active = this.active.get(id)
    if (active) {
      active.controller.abort()
      await active.done
    }
    return this.get(id)
  }
  async close() {
    this.closing = true
    const jobs = [...this.active.values()]
    for (const job of jobs) job.controller.abort()
    await Promise.allSettled(jobs.map((job) => job.done))
  }
}
