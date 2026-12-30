import type { DatabaseSync } from 'node:sqlite'
import { PersonalityEditsSchema, type Personality } from '@hamomo/shared'

export function readEdits(db: DatabaseSync) {
  const rows = db.prepare('SELECT citizen, settings FROM personalities ORDER BY citizen').all()
  return PersonalityEditsSchema.parse(
    Object.fromEntries(rows.map((row) => [String(row.citizen), JSON.parse(String(row.settings))])),
  )
}
export function writeEdit(db: DatabaseSync, id: string, values?: Personality) {
  if (values) {
    db.prepare('INSERT OR REPLACE INTO personalities (citizen, settings) VALUES (?,?)').run(
      id,
      JSON.stringify(values),
    )
  } else {
    db.prepare('DELETE FROM personalities WHERE citizen=?').run(id)
  }
}
