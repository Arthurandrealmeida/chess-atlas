import { positionIndex } from '../core/positionIndex'
import Dexie, { type Table } from 'dexie'
import type { Analysis, Game, Note, Profile, Attempt, Collection } from '../types'
type Revision = { profile: string; epoch: string; seq: number }
type Summary = { id: string; profile: string; date: number; seq: number; index: Uint32Array }
function summary(g: Game, seq: number): Summary {
  return { id: g.id, profile: g.profile, date: g.date, seq, index: positionIndex(g.steps) }
}
class Atlas extends Dexie {
  summaries!: Table<Summary, string>
  revisions!: Table<Revision, string>
  games!: Table<Game, string>
  profiles!: Table<Profile, string>
  notes!: Table<Note, string>
  attempts!: Table<Attempt, string>
  collections!: Table<Collection, string>
  checkpoints!: Table<{ id: string; profile: string; analysis: Analysis }, string>
  constructor() {
    super('chess-atlas')
    this.version(1).stores({
      games: 'id,profile,[profile+date],[profile+opening]',
      profiles: 'id',
      notes: 'id,profile,game',
      collections: 'id,profile',
      attempts: 'id,profile,due',
    })
    this.version(2).stores({ checkpoints: 'id,profile' })
    this.version(3)
      .stores({ summaries: 'id,profile,[profile+seq]', revisions: 'profile' })
      .upgrade(async (tx) => {
        const source = tx.table<Game, string>('games')
        const ids = await source.toCollection().primaryKeys()
        const profiles = new Set<string>()
        for (let i = 0; i < ids.length; i += 250) {
          const records = await source.bulkGet(ids.slice(i, i + 250))
          const heads = records.flatMap((g) => {
            if (!g) return []
            profiles.add(g.profile)
            return [summary(g, 1)]
          })
          await tx.table('summaries').bulkPut(heads)
        }
        await tx
          .table('revisions')
          .bulkPut([...profiles].map((profile) => ({ profile, seq: 1, epoch: crypto.randomUUID() })))
      })
  }
}
export const db = new Atlas()
export const gameTables = [db.games, db.summaries, db.revisions] as const
export const tables = [...gameTables, db.notes, db.collections, db.attempts, db.checkpoints] as const
export const byProfile = <T>(table: Table<T, string>, id: string) =>
  table.where('profile').equals(id).toArray()
// Call from the same read-write transaction as the corresponding game write.
async function advance(profile: string) {
  const old = await db.revisions.get(profile)
  const seq = (old?.seq ?? 0) + 1
  await db.revisions.put({ profile, seq, epoch: old?.epoch ?? crypto.randomUUID() })
  return seq
}
export async function writeGames(profile: string, games: Game[]) {
  if (!games.length) return
  if (games.some((g) => g.profile !== profile)) throw Error('Partida de outro perfil')
  const seq = await advance(profile)
  await db.games.bulkPut(games)
  await db.summaries.bulkPut(games.map((g) => summary(g, seq)))
}
export async function saveAnalysis(g: Game, analysis: Analysis) {
  await db.transaction('rw', [...gameTables, db.checkpoints], async () => {
    const current = await db.games.get(g.id)
    if (
      !current ||
      current.profile !== g.profile ||
      current.steps.length !== g.steps.length ||
      current.steps.some((s, i) => s.fen !== g.steps[i].fen)
    )
      return
    await db.games.update(g.id, { analysis })
    const seq = await advance(g.profile)
    if (!(await db.summaries.update(g.id, { seq }))) await db.summaries.put(summary(current, seq))
    await db.checkpoints.delete(g.id)
  })
}
export async function clearAnalyses(profile: string) {
  await db.transaction('rw', [...gameTables], async () => {
    const seq = await advance(profile)
    await db.games.where('profile').equals(profile).modify({ analysis: undefined })
    await db.summaries.where('profile').equals(profile).modify({ seq })
  })
}
export async function clearProfile(id: string) {
  for (const t of tables) await t.where('profile').equals(id).delete()
  await db.profiles.delete(id)
}
export async function erase(id: string) {
  await db.transaction('rw', db.tables, () => clearProfile(id))
}
export async function saveNote(g: Game, i: number, data: Partial<Note>) {
  const id = g.id + '@' + i
  await db.transaction('rw', db.notes, async () => {
    const old = await db.notes.get(id)
    await db.notes.put({ collections: [], ...old, ...data, id, profile: g.profile, game: g.id, ply: i })
  })
}
