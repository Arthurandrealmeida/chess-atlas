import { progress } from '../core/progress'
import { mergeGame } from '../core/mergeGame'
import type { Game, Profile } from '../types'
import { db, gameTables, writeGames } from './db'
import { running, type Control, type Progress } from './importControl'
import type { ImportBatch, ImportJob, ImportReply } from './importProtocol'

function checkAttachment(original: Game, batch: ImportBatch) {
  if (batch.total !== 1 || !batch.games.length)
    throw Error('Selecione o PGN de uma única partida encerrada.')
  const game = batch.games[0]
  if (game.url && original.url && game.url !== original.url) throw Error('URLs incompatíveis')
  if (game.date && original.date && Math.abs(game.date - original.date) > 86400000)
    throw Error('Datas incompatíveis')
  if (
    !(game.url && original.url) &&
    !(game.date && original.date) &&
    !confirm(
      'O PGN não possui ID ou data suficientes. Anexar após conferir jogadores, resultado e todos os lances?',
    )
  )
    throw Error('Anexo cancelado')
  game.id = original.id
}

async function createDemoLibrary(games: Game[]) {
  const collections = ['Rever mates', 'Com as pretas', 'Siciliana'].map((name, index) => ({
    id: 'demo-' + index,
    name,
    profile: 'demo',
    order: index,
    cover: index,
  }))
  await db.collections.bulkPut(collections)
  await db.notes.bulkPut(
    games.slice(0, 60).map((game, index) => {
      const matches = [
        game.result !== 'Vitória' && game.steps.some((step) => step.mates),
        game.side === 'black',
        game.opening === 'Siciliana',
      ]
      return {
        profile: 'demo',
        game: game.id,
        id: game.id + '@-1',
        ply: -1,
        star: index === 0,
        collections: collections.filter((_, i) => matches[i]).map((item) => item.id),
      }
    }),
  )
}

async function saveBatch(profile: Profile, batch: ImportBatch, attach?: Game) {
  if (attach) checkAttachment(attach, batch)
  const { games, errors } = batch
  return db.transaction('rw', [...gameTables, db.profiles, db.collections, db.notes], async () => {
    const previous = await db.games.bulkGet(games.map((game) => game.id))
    const updates = new Map<string, Game>()
    games.forEach((game, index) => {
      try {
        updates.set(game.id, mergeGame(updates.get(game.id) ?? previous[index], game))
      } catch (error) {
        if (attach) throw error
        errors.push(String(error))
      }
    })
    if (updates.size) {
      const isNew = !(await db.profiles.get(profile.id))
      if (isNew) await db.profiles.put(profile)
      const records = [...updates.values()]
      await writeGames(profile.id, records)
      if (isNew && profile.demo) await createDemoLibrary(records)
    }
    await db.profiles.update(profile.id, { errors: errors.slice(-100) })
    return updates.size
  })
}

export async function ingest(
  { attach, ...job }: ImportJob & { attach?: Game },
  control: Control,
  show: Progress,
  first: () => void,
) {
  await running(control)
  const { signal, now = () => performance.now() } = control
  const started = now()
  const worker = new Worker(new URL('../workers/import.ts', import.meta.url), { type: 'module' })
  let count = 0
  const processBatch = async (batch: ImportBatch) => {
    await running(control)
    const saved = await saveBatch(job.profile, batch, attach)
    await running(control)
    if (!count && saved) first()
    count += saved
    show(
      progress(batch.done, batch.total, now() - started) +
        (batch.excluded ? ' · ' + batch.excluded + ' excluídas' : ''),
    )
    if (batch.done === batch.total && !count && batch.errors.length && !job.entries)
      throw Error(batch.errors[0])
  }

  try {
    return await new Promise<number>((resolve, reject) => {
      signal.onabort = () => reject(signal.reason)
      if (signal.aborted) return reject(signal.reason)
      worker.onerror = () => reject(Error('Falha no leitor de partidas'))
      worker.onmessage = async ({ data }: MessageEvent<ImportReply>) => {
        if ('error' in data) return reject(Error(data.error))
        try {
          await processBatch(data)
          if (data.done === data.total) resolve(count)
          else worker.postMessage('next')
        } catch (error) {
          reject(error)
        }
      }
      worker.postMessage(job)
    })
  } finally {
    worker.terminate()
    signal.onabort = null
  }
}
