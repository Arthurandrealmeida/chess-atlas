import type { Entry, Game, Profile, Side } from '../types'

export type ImportJob = { profile: Profile; entries?: Entry[]; text?: string; force?: Side }
export type ImportBatch = {
  games: Game[]
  done: number
  total: number
  errors: string[]
  excluded: number
}
export type ImportReply = ImportBatch | { error: string }
