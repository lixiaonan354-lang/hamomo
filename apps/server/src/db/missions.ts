import type { DatabaseSync } from 'node:sqlite'
import { ReportSnapshotSchema, type ReportSnapshot } from '@hamomo/shared'
export class MissionStore {
  constructor(private readonly db: DatabaseSync) {
    db.exec(`CREATE TABLE IF NOT EXISTS missions (
 id TEXT PRIMARY KEY,created INTEGER NOT NULL,stage TEXT NOT NULL,body TEXT NOT NULL
 ) STRICT;
 CREATE TABLE IF NOT EXISTS artifacts(
 id TEXT PRIMARY KEY, mission TEXT NOT NULL REFERENCES missions(id) ON DELETE CASCADE, jpeg BLOB NOT NULL
 ) STRICT;
 CREATE INDEX IF NOT EXISTS artifact_mission ON artifacts(mission);
 CREATE INDEX IF NOT EXISTS mission_time ON missions(created DESC);`)
    // Transient secrets cannot be restored. Keep interrupted snapshots inspectable.
    for (const row of db
      .prepare("SELECT body FROM missions WHERE stage NOT IN ('completed','failed','cancelled')")
      .all()) {
      const saved = ReportSnapshotSchema.safeParse(JSON.parse(String(row.body)))
      if (saved.success)
        this.put({ ...saved.data, stage: 'failed', notices: [...saved.data.notices, 'interrupted'] })
    }
    this.trim()
  }
  put(snapshot: ReportSnapshot) {
    this.db
      .prepare(
        'INSERT INTO missions VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET stage=excluded.stage,body=excluded.body',
      )
      .run(snapshot.id, snapshot.createdAt, snapshot.stage, JSON.stringify(snapshot))
  }
  trim() {
    this.db.exec(
      "DELETE FROM missions WHERE id IN (SELECT id FROM missions WHERE stage IN ('completed','cancelled','failed') ORDER BY created DESC, rowid DESC LIMIT -1 OFFSET 30)",
    )
  }
  artifact(id: string, token: string) {
    const data = this.db
      .prepare('SELECT jpeg FROM artifacts WHERE mission=? AND id=?')
      .get(id, token)?.jpeg
    return data instanceof Uint8Array ? Buffer.from(data) : undefined
  }
  saveArtifact(id: string, key: string, bytes: Buffer) {
    const total = Number(
      this.db
        .prepare('SELECT COALESCE(sum(length(jpeg)),0) AS bytes FROM artifacts WHERE mission=?')
        .get(id)?.bytes,
    )
    if (bytes.length > 500000 || total + bytes.length > 5 * 1024 * 1024) return
    this.db.prepare('INSERT INTO artifacts VALUES(?,?,?)').run(key, id, bytes)
    return '/api/missions/' + id + '/artifacts/' + key
  }
  list() {
    const rows = this.db
      .prepare(
        `SELECT id,created AS createdAt,stage,
 json_extract(body,'$.config.target') AS target,json_extract(body,'$.config.scenario') AS scenario,
 json_extract(body,'$.config.duration') AS duration,json_extract(body,'$.config.observe') AS observe, json_array_length(body,'$.bugs') AS bugs FROM missions ORDER BY created DESC, rowid DESC LIMIT 30`,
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
