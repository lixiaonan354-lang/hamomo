import type { DatabaseSync } from 'node:sqlite'
import { ReportSnapshotSchema, type ReportSnapshot } from '@hamomo/shared'
export class MissionStore {
  constructor(private readonly db: DatabaseSync) {
    db.exec(`CREATE TABLE IF NOT EXISTS missions (
 id TEXT PRIMARY KEY,created INTEGER NOT NULL,stage TEXT NOT NULL,body TEXT NOT NULL
 ) STRICT;
 CREATE INDEX IF NOT EXISTS mission_time ON missions(created DESC);`)
    // Transient secrets cannot be restored. Keep interrupted snapshots inspectable.
    for (const row of db
      .prepare("SELECT body FROM missions WHERE stage NOT IN ('completed','failed','cancelled')")
      .all()) {
      const saved = ReportSnapshotSchema.safeParse(JSON.parse(String(row.body)))
      if (saved.success)
        this.put({ ...saved.data, stage: 'failed', notices: [...saved.data.notices, 'interrupted'] })
    }
  }
  put(snapshot: ReportSnapshot) {
    this.db
      .prepare('INSERT OR REPLACE INTO missions VALUES(?,?,?,?)')
      .run(snapshot.id, snapshot.createdAt, snapshot.stage, JSON.stringify(snapshot))
  }
  trim() {
    this.db.exec(
      "DELETE FROM missions WHERE id IN (SELECT id FROM missions WHERE stage IN ('completed','cancelled','failed') ORDER BY created DESC LIMIT -1 OFFSET 30)",
    )
  }
  list() {
    const rows = this.db
      .prepare(
        `SELECT id,created AS createdAt,stage,
 json_extract(body,'$.config.target') AS target,json_extract(body,'$.config.scenario') AS scenario,
 json_extract(body,'$.config.duration') AS duration, json_array_length(body,'$.bugs') AS bugs FROM missions ORDER BY created DESC LIMIT 30`,
      )
      .all()
    return rows
  }
  read(id: string) {
    const row = this.db.prepare('SELECT body FROM missions WHERE id=?').get(id)
    if (!row) return
    const data = ReportSnapshotSchema.safeParse(JSON.parse(String(row.body)))
    return data.success ? data.data : undefined
  }
}
