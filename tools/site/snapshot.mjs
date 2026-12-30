// site.sh sends this code to Node inside the container. Only the SQLite
// snapshot itself travels through stdin/stdout. Keep diagnostics on stderr.
import assert from 'node:assert/strict'
import { createReadStream, createWriteStream, existsSync, linkSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync, backup } from 'node:sqlite'
import { pipeline } from 'node:stream/promises'

const mode = process.argv[1]
const data = process.env.HAMOMO_DATA_DIR
assert.ok(data && ['backup', 'restore'].includes(mode))
const live = join(data, 'hamomo.sqlite')

function check(file) {
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;')
    assert.equal(db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok')
    const table = db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?")
    for (const name of ['missions', 'artifacts', 'personalities', 'cohorts'])
      assert.ok(table.get(name), 'Expected a Hamomo backup')
  } finally {
    db.close()
  }
}

// Use the volume rather than a memory-backed /tmp for larger histories.
const dir = mkdtempSync(join(data, '.snapshot-'))
const temp = join(dir, 'hamomo.sqlite')
try {
  if (mode === 'backup') {
    const db = new DatabaseSync(live, { readOnly: true })
    try {
      await backup(db, temp)
    } finally {
      db.close()
    }
    check(temp)
    await pipeline(createReadStream(temp), process.stdout)
  } else {
    for (const suffix of ['', '-wal', '-shm', '-journal'])
      assert.ok(!existsSync(live + suffix), 'Refusing to replace existing history')
    await pipeline(process.stdin, createWriteStream(temp, { flags: 'wx', mode: 0o600 }))
    check(temp)
    // A racing startup cannot have its database replaced.
    linkSync(temp, live)
    console.error('Verified and restored the Hamomo history. Run sh site.sh start.')
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
