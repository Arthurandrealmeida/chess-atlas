import { demo } from '../src/core/demo'
import { parseEntry } from '../src/core/import'
import { positionIndex } from '../src/core/positionIndex'
import { key } from '../src/types'
import { graphGame, layout, locate } from '../src/core/graph'
import { periods, measure } from '../src/core/stats'
import { writeFileSync } from 'node:fs'
const samples = []
for (const n of [100, 1000, 5000, 10000]) {
  const entries = demo(n)
  const start = performance.now()
  const games = entries.map((e) => parseEntry(e, 'demo', 'Atlas'))
  const parse = performance.now()
  const result = layout(
    games.map((g) => graphGame(g, new Set(), 12)),
    1,
    430,
  )
  const graph = performance.now()
  const filtered = periods(
    games.filter((g) => g.speed === 'Rápidas'),
    'n1000',
  )
  const rates = Array.from({ length: 5 }, (_, i) => measure(filtered.now, i).N)
  const end = performance.now()
  const bytes = games.reduce((sum, g) => sum + positionIndex(g.steps).byteLength, 0)
  const queries = [...new Set(games.slice(0, 100).map((g) => key(g.steps.at(-1)!.fen)))].slice(0, 40)
  const built = performance.now()
  const baseline = queries.map((fen) => {
    const prefix = fen + ' '
    let visits = 0
    for (const g of games)
      for (const s of g.steps) if (s.fen.startsWith(prefix) || s.fen === fen) visits++
    return visits
  })
  const scanned = performance.now()
  const indexed = queries.map((fen) => locate(games, fen).length)
  const lookedUp = performance.now()
  if (baseline.some((n, i) => n !== indexed[i]))
    throw new Error('Contagem do índice divergiu da varredura')
  samples.push({
    queries: queries.length,
    scanMs: +(scanned - built).toFixed(2),
    lookupMs: +(lookedUp - scanned).toFixed(2),
    indexKiB: Math.round(bytes / 1024),
    games: n,
    plies: games.reduce((v, g) => v + g.steps.length - 1, 0),
    parseMs: Math.round(parse - start),
    mapMs: Math.round(graph - parse),
    nodes: result.total,
    shown: result.nodes.length,
    filtersMs: +(end - graph).toFixed(2),
    processHeapMiB: Math.round(process.memoryUsage().heapUsed / 1048576),
    rates,
  })
}
console.table(samples)
writeFileSync('docs/escala.json', JSON.stringify(samples, null, 2))
