import sample from '../core/sample.json'
import type { Game } from '../types'
import type { ImportJob, ImportBatch } from '../services/importProtocol'

// A small first batch opens the profile early. Subsequent batches wait for the
// preceding transaction so a pause never queues the rest of a large file in memory.
async function* batches({ profile, force, entries, text }: ImportJob): AsyncGenerator<ImportBatch> {
  // Install the message handler before loading the asynchronous opening catalogue.
  const { parseEntry, splitPGN } = await import('../core/import')
  const source = entries ?? (profile.demo ? (await import('../core/demo')).demo() : splitPGN(text || ''))
  const total = source.length
  const errors: string[] = []
  let excluded = 0
  let done = 0
  do {
    const games: Game[] = []
    const limit = Math.min(total, done === 0 ? 100 : done === 100 ? 1000 : done + 2500)
    for (; done < limit; done++) {
      try {
        const game = parseEntry(source[done], profile.id, profile.name, force)
        if (profile.demo) {
          const signature = [game.steps[0].fen, ...game.steps.slice(1).map((step) => step.uci)].join('|')
          game.analysis = (sample as Record<string, Game['analysis']>)[signature]
        }
        games.push(game)
      } catch (error) {
        excluded++
        if (errors.length === 100) errors.shift()
        errors.push(done + 1 + ' · ' + (error as Error).message)
      }
    }
    yield { games, done, total, errors, excluded }
  } while (done < total)
}

let reader: AsyncGenerator<ImportBatch>
self.onmessage = async ({ data }: MessageEvent<ImportJob | 'next'>) => {
  try {
    if (data !== 'next') reader = batches(data)
    const batch = await reader.next()
    if (!batch.done) postMessage(batch.value)
  } catch (error) {
    postMessage({ error: String(error) })
  }
}
