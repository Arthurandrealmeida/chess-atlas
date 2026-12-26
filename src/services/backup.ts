import { line } from '../core/chess'
import {
  speeds,
  type Game,
  type Analysis,
  type Note,
  type Attempt,
  type Profile,
  type Collection,
} from '../types'
import { clearProfile, db, writeGames } from './db'

export type Backup = {
  version: 1
  p: Profile
  games: Game[]
  notes: Note[]
  attempts: Attempt[]
  collections: Collection[]
}
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function validateProfile(profile: Profile) {
  const { id, name, demo, errors, queue, session, remaining, avatar, joined, plan } = profile
  if (
    typeof id !== 'string' ||
    !/^[a-z0-9-]{1,80}$/i.test(id) ||
    (demo ?? false) !== (id === 'demo') ||
    typeof name !== 'string' ||
    !name.trim() ||
    ![errors, queue, session, remaining].every((list) => list === undefined || strings(list)) ||
    (avatar != null && typeof avatar !== 'string') ||
    (joined != null && !Number.isFinite(joined)) ||
    !Object.values(profile.sync ?? {}).every(Number.isFinite) ||
    !Object.values(profile.ratings ?? {}).every(Number.isFinite) ||
    (plan != null && ![0, 1, 2].includes(plan)) ||
    ![profile.threshold, profile.gap, profile.size].every(
      (value) => value == null || Number.isFinite(value),
    )
  )
    throw Error('Perfil inválido')
}

function validateAnalysis(game: Game, analysis: Analysis) {
  const { config, complete, points, verified } = analysis
  if (
    typeof config !== 'string' ||
    typeof complete !== 'boolean' ||
    !points ||
    (complete && game.steps.some((_, i) => !points[i]))
  )
    throw Error('Análise inválida')
  for (const table of [points, verified ?? {}]) {
    if (typeof table !== 'object' || Array.isArray(table)) throw Error('Análise inválida')
    for (const [key, point] of Object.entries(table)) {
      const index = Number(key)
      if (
        !Number.isInteger(index) ||
        String(index) !== key ||
        !game.steps[index] ||
        !strings(point.pv) ||
        !Number.isFinite(point.depth) ||
        (point.cp !== undefined && !Number.isFinite(point.cp)) ||
        (point.mate !== undefined && !Number.isFinite(point.mate)) ||
        (point.cp === undefined) === (point.mate === undefined)
      )
        throw Error('Avaliação inválida')
      line(game.steps[index].fen, point.pv)
    }
  }
}

function validateGame(game: Game, reference: Game) {
  if (
    game.steps.length !== reference.steps.length ||
    game.steps.some((step, i) => {
      const expected = reference.steps[i]
      return (
        step.fen !== expected.fen ||
        step.uci !== expected.uci ||
        step.san !== expected.san ||
        step.material !== expected.material ||
        step.end !== expected.end ||
        typeof (step.comment ?? '') !== 'string' ||
        typeof (step.eval ?? '') !== 'string' ||
        typeof (step.book ?? '') !== 'string' ||
        (step.clock != null && !Number.isFinite(step.clock)) ||
        JSON.stringify(step.mates) !== JSON.stringify(expected.mates)
      )
    })
  )
    throw Error('Sequência inválida')

  if (
    ![
      game.white,
      game.black,
      game.opponent,
      game.end,
      game.opening,
      game.tc,
      game.source,
      game.accuracySource ?? '',
      game.eco ?? '',
      game.line ?? '',
    ].every((value) => typeof value === 'string') ||
    !speeds.includes(game.speed) ||
    !Number.isFinite(new Date(game.date).getTime()) ||
    !Number.isFinite(game.date) ||
    game.result !== reference.result ||
    game.opponent !== reference.opponent ||
    ![game.rating, game.other, game.duration].every(
      (value) => value == null || Number.isFinite(value),
    ) ||
    !game.accuracy ||
    !Object.values(game.accuracy).every(
      (value) => Number.isFinite(value) && value >= 0 && value <= 100,
    ) ||
    (game.attached && !strings(game.attached))
  )
    throw Error('Metadados inválidos')
  if (game.analysis) validateAnalysis(game, game.analysis)
}

function validateLibrary({ p, notes, collections, attempts }: Backup, games: Map<string, Game>) {
  for (const items of [notes, attempts, collections]) {
    const ids = new Set<string>()
    for (const item of items) {
      if (item.profile !== p.id || typeof item.id !== 'string' || !item.id || ids.has(item.id))
        throw Error('Registro repetido ou de outro perfil')
      ids.add(item.id)
    }
  }
  for (const item of [...notes, ...attempts]) {
    const game = games.get(item.game)
    if (
      !game ||
      !Number.isInteger(item.ply) ||
      item.ply < -1 ||
      item.ply >= game.steps.length ||
      item.id !== item.game + '@' + item.ply
    )
      throw Error('Referências inválidas')
  }
  if (
    collections.some(
      (item) =>
        typeof item.name !== 'string' ||
        !Number.isInteger(item.cover) ||
        item.cover < 0 ||
        item.cover > 3 ||
        !Number.isFinite(item.order),
    )
  )
    throw Error('Biblioteca inválida')
  for (const note of notes) {
    if (
      !strings(note.collections) ||
      !strings(note.links ?? []) ||
      ![note.text, note.tags, note.variation].every((value) => typeof (value ?? '') === 'string')
    )
      throw Error('Nota inválida')
    if (note.variation)
      line(games.get(note.game)!.steps[Math.max(note.ply, 0)].fen, note.variation.trim().split(/\s+/))
  }
  for (const attempt of attempts) {
    const { ms, due, stage, right, tries, events = [] } = attempt
    if (
      ![ms, due, stage, right, tries].every(Number.isFinite) ||
      !Number.isInteger(stage) ||
      stage < 0 ||
      stage > 4 ||
      !Array.isArray(events) ||
      events.some(
        (event) =>
          ![event.date, event.hint, event.ms].every(Number.isFinite) ||
          typeof event.correct !== 'boolean' ||
          typeof event.move !== 'string',
      )
    )
      throw Error('Tentativa inválida')
  }
}

export async function validateBackup(text: string) {
  const data = JSON.parse(text) as Backup
  if (
    data?.version !== 1 ||
    !data.p ||
    ![data.games, data.notes, data.attempts, data.collections].every(Array.isArray)
  )
    throw Error('Formato de backup inválido')
  const { p, games } = data
  validateProfile(p)
  const { parseEntry, urlOf } = await import('../core/import')
  const byId = new Map<string, Game>()
  for (const game of games) {
    if (
      game.profile !== p.id ||
      !game.id.startsWith(p.id + ':') ||
      byId.has(game.id) ||
      game.url !== urlOf(game.url) ||
      !['white', 'black'].includes(game.side)
    )
      throw Error('Partida de outro perfil ou URL inconsistente')
    validateGame(game, parseEntry({ pgn: game.pgn }, p.id, p.name, game.side))
    byId.set(game.id, game)
  }
  validateLibrary(data, byId)
  return data
}

export async function restore(b: Backup) {
  await db.transaction('rw', db.tables, async () => {
    for (const x of b.collections) {
      const existing = await db.collections.get(x.id)
      if (existing && existing.profile !== b.p.id) throw Error('Conflito com outra biblioteca')
    }
    await clearProfile(b.p.id)
    await db.profiles.put(b.p)
    await writeGames(b.p.id, b.games)
    await db.notes.bulkPut(b.notes)
    await db.collections.bulkPut(b.collections)
    await db.attempts.bulkPut(b.attempts)
  })
}
