// Rebuild with node --import tsx tools/assign-portraits.mjs
// Only synthetic indices are stored. No names or profile data.
import { writeFile } from 'node:fs/promises'
import { format } from 'prettier'
import { connections, getCitizens } from '@hamomo/shared'
import { choice } from '../apps/web/src/design/portraitChoice.ts'

const numberOf = (id) => Number(id.slice(3))

// People who can appear together are at most two edges apart. Resolve
// only their collisions, in catalogue order, so a person keeps the same
// face across lookups, languages, filters, missions and personality edits.
function assign() {
  const pool = getCitizens()
  const faces = new Map()
  const displaced = []
  const seen = new Uint16Array(45)
  for (const p of pool) {
    const i = numberOf(p.id)

    const avoid = (id) => {
      const face = faces.get(id)
      if (face != null) seen[face] = i
    }
    for (const neighbour of connections(p.id)) {
      avoid(neighbour.id)
      for (const peer of connections(neighbour.id)) avoid(peer.id)
    }
    for (let j = 0; j < 45; j++) {
      const face = choice(p, j)
      if (seen[face] !== i) {
        faces.set(p.id, face)
        if (j) displaced.push(i * 64 + face)
        break
      }
    }
  }
  if (faces.size !== pool.length) throw Error('Missing portrait')
  return displaced
}

const path = 'apps/web/src/design/portraitOverrides.json'
await writeFile(path, await format(JSON.stringify(assign()), { filepath: path, printWidth: 104 }))
