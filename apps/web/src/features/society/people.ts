import { serviceFetch } from '../../session'
import { createContext, useContext, useEffect, useState } from 'react'
import {
  PersonalityEditsSchema,
  type Personality,
  type PersonalityEdits,
  type Profile,
} from '@hamomo/shared'
import { apiBase, type Connection } from '../../api'
import { preference } from '../../i18n'

function storedEdits() {
  try {
    return PersonalityEditsSchema.parse(JSON.parse(preference('people') ?? '{}'))
  } catch {
    return {}
  }
}
export function usePeopleStore(connection: Connection) {
  const showcase = connection === 'showcase'
  const [edits, setEdits] = useState<PersonalityEdits>(() => (showcase ? storedEdits() : {}))
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>(showcase ? 'ready' : 'loading')
  const [revision, refresh] = useState(0)
  useEffect(() => {
    if (connection !== 'ready') return
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 9000)
    let active = true
    setStatus('loading')
    void serviceFetch(apiBase + '/personas/personalities', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const values = PersonalityEditsSchema.parse(await res.json())
        if (active) {
          setEdits(values)
          setStatus('ready')
        }
      })
      .catch(() => {
        if (active) setStatus('error')
      })
      .finally(() => window.clearTimeout(timeout))
    return () => {
      active = false
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [connection, revision])

  async function save(id: string, values?: Personality) {
    if (status !== 'ready') throw Error()
    const next = { ...edits }
    if (values) next[id] = values
    else delete next[id]
    if (connection === 'ready') {
      const res = await serviceFetch(apiBase + '/personas/' + id + '/personality', {
        method: values ? 'POST' : 'DELETE',
        signal: AbortSignal.timeout(9000),
        headers: values ? { 'content-type': 'application/json' } : undefined,
        body: values ? JSON.stringify(values) : undefined,
      })
      if (!res.ok) throw Error()
    } else if (!showcase || !preference('people', JSON.stringify(next))) throw Error()
    setEdits(next)
  }
  return { connection, edits, save, status, retry: () => refresh((n) => n + 1) }
}
type PeopleState = ReturnType<typeof usePeopleStore> & { profile: Profile }
export const PeopleContext = createContext<PeopleState | null>(null)
export function usePeople() {
  const value = useContext(PeopleContext)
  if (!value) throw new Error('Missing PeopleContext')
  return value
}
