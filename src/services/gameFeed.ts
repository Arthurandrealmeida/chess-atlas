import { progress } from '../core/progress'
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Game } from '../types'
import { attachIndex } from '../core/positionIndex'
import { db, gameTables, byProfile } from './db'

// One snapshot per subscriber. A replacement backup changes epoch, so even reused IDs
// start from an empty snapshot. A missed notification is covered by the revision range.
export function gameReader(profile: string, report?: (s: string) => void) {
  let epoch = '',
    seq = 0,
    ordered: Game[] = []
  const slots = new Map<string, number>()
  return async () => {
    if (!profile) return []
    return db.transaction('r', [...gameTables], async () => {
      const revision = await db.revisions.get(profile)
      if (!revision) {
        epoch = ''
        seq = 0
        slots.clear()
        ordered = []
        return ordered
      }
      const fresh = revision.epoch !== epoch
      if (!fresh && seq === revision.seq) return ordered
      const changed = async () => {
        const heads = await db.summaries
          .where('[profile+seq]')
          .between([profile, seq], [profile, revision.seq], false, true)
          .toArray()
        return [heads, await db.games.bulkGet(heads.map((h) => h.id))] as const
      }
      const initial = async () => {
        const heads = await byProfile(db.summaries, profile)
        if (heads.length < 500) return [heads, await byProfile(db.games, profile)] as const
        const records: (Game | undefined)[] = []
        const started = performance.now()
        for (let i = 0; i < heads.length; i += 400) {
          report?.(progress(i, heads.length, performance.now() - started))
          records.push(...(await db.games.bulkGet(heads.slice(i, i + 400).map((h) => h.id))))
        }
        return [heads, records] as const
      }
      const [heads, records] = fresh ? await initial() : await changed()
      const entries = new Map(heads.map((h) => [h.id, h]))
      const next = fresh ? [] : ordered.slice()
      let resort = fresh
      if (fresh) slots.clear()
      for (const g of records) {
        if (!g || g.profile !== profile) continue
        const head = entries.get(g.id)
        if (head) attachIndex(g.steps, head.index)
        const index = slots.get(g.id)
        if (index === undefined) {
          next.push(g)
          resort = true
        } else {
          resort ||= next[index].date !== g.date
          next[index] = g
        }
      }
      if (resort) {
        next.sort((a, b) => b.date - a.date || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        next.forEach((g, i) => slots.set(g.id, i))
      }
      epoch = revision.epoch
      seq = revision.seq
      ordered = next
      return ordered
    })
  }
}
export function useGames(profile: string) {
  const [loading, report] = useState('')
  const read = useMemo(() => gameReader(profile, report), [profile])
  const result = useLiveQuery(read, [read])
  return { games: result?.length && result[0].profile !== profile ? undefined : result, loading }
}
