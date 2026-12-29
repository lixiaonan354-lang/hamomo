import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { makeReport, scenarioConfig } from '@hamomo/shared'
import { expect, it } from 'vitest'
import { openDatabase, saveCohort, presets } from './database'
import { MissionStore } from './missions'

it('uses file-backed WAL and retains the newest 30 terminal jobs plus active jobs, cascading artifacts', () => {
  const root = mkdtempSync(join(tmpdir(), 'hamomo-retention-'))
  const file = join(root, 'db.sqlite')
  let db = openDatabase(file)
  try {
    expect(db.prepare('PRAGMA journal_mode').get()?.journal_mode).toBe('wal')
    expect(db.prepare('PRAGMA foreign_keys').get()?.foreign_keys).toBe(1)
    const store = new MissionStore(db)
    const config = scenarioConfig('campus')
    store.put(makeReport(config, 'active', 1))
    for (let i = 0; i < 35; i++) {
      const s = makeReport(config, 'job' + i, 10 + i)
      store.put({ ...s, stage: i % 2 === 0 ? 'completed' : 'cancelled' })
      store.saveArtifact(s.id, 'shot' + i, Buffer.from([i]))
    }
    store.trim()
    expect(store.list()).toHaveLength(30)
    expect(store.read('active')?.stage).toBe('queued')
    expect(store.read('job4')).toBeUndefined()
    expect(store.read('job5')?.stage).toBe('cancelled')
    expect(store.artifact('job4', 'shot4')).toBeUndefined()
    expect(store.artifact('job5', 'shot5')).toEqual(Buffer.from([5]))
    expect(store.artifact('active', 'shot5')).toBeUndefined()
    expect(db.prepare('select count(*) as n from artifacts').get()?.n).toBe(30)
    store.put(makeReport(config, 'interrupted', 100))
    db.close()
    db = openDatabase(file)
    const restored = new MissionStore(db)
    expect(restored.read('interrupted')).toMatchObject({ stage: 'failed', notices: ['interrupted'] })
    expect(db.prepare('select count(*) as n from missions').get()?.n).toBe(30)
    expect(db.prepare('PRAGMA integrity_check').get()?.integrity_check).toBe('ok')
  } finally {
    if (db.isOpen) db.close()
    rmSync(root, { recursive: true, force: true })
  }
})
it('caps every JPEG at 500,000 bytes, a mission at 5 MiB and saved profiles at 50', () => {
  const db = openDatabase()
  try {
    const store = new MissionStore(db)
    const c = scenarioConfig('checkout')
    store.put(makeReport(c, 'images', 2))
    expect(store.saveArtifact('images', 'big', Buffer.alloc(500001))).toBeUndefined()
    const image = Buffer.alloc(500000)
    for (let i = 0; i < 10; i++) expect(store.saveArtifact('images', 's' + i, image)).toBeTruthy()
    expect(store.saveArtifact('images', 'last', Buffer.alloc(5 * 1024 * 1024 - 5000000))).toBeTruthy()
    expect(store.saveArtifact('images', 'extra', Buffer.alloc(1))).toBeUndefined()
    for (let i = 0; i < 52; i++) saveCohort(db, 'C' + i, c.profile)
    expect(presets(db)).toHaveLength(50)
    expect(presets(db)[0]?.name).toBe('C51')
    expect(presets(db).at(-1)?.name).toBe('C2')
  } finally {
    db.close()
  }
})
