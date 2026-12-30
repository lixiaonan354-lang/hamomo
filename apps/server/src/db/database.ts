import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ProfileSchema, type Profile } from '@hamomo/shared'
export function openDatabase(filename = ':memory:') {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(filename)
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
 PRAGMA busy_timeout=3000;
 PRAGMA journal_size_limit=8388608;
 PRAGMA wal_autocheckpoint=512;
 CREATE TABLE IF NOT EXISTS personalities (
  citizen TEXT PRIMARY KEY, settings TEXT NOT NULL
 ) STRICT;
 CREATE TABLE IF NOT EXISTS cohorts (
  name TEXT PRIMARY KEY, profile TEXT NOT NULL, updated INTEGER NOT NULL
 ) STRICT;`)
  return db
}
export function saveCohort(db: DatabaseSync, name: string, profile: Profile) {
  db.prepare('INSERT OR REPLACE INTO cohorts VALUES (?,?,?)').run(
    name,
    JSON.stringify(profile),
    Date.now(),
  )
  db.exec(
    'DELETE FROM cohorts WHERE name NOT IN (SELECT name FROM cohorts ORDER BY updated DESC, rowid DESC LIMIT 50)',
  )
}
export function presets(db: DatabaseSync) {
  return db
    .prepare('SELECT name,profile FROM cohorts ORDER BY updated DESC, rowid DESC')
    .all()
    .map((row) => ({
      name: String(row.name),
      profile: ProfileSchema.parse(JSON.parse(String(row.profile))),
    }))
}
