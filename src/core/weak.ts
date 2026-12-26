import { type Game, key, own, rate } from '../types'
import { loss, wilson } from './stats'
export type Finding = {
  position: string
  move: string
  name: string
  side: string
  wins: number
  games: string[]
  base: number
  training?: { id: string; ply: string }
  missed: number
  errors: number
  ci: number[]
  weight: number
}
export function recurring(gs: Game[]) {
  const buckets = new Map<string, Finding>()
  for (const speed of new Set(gs.map((g) => g.speed)))
    for (const side of ['white', 'black']) {
      const games = gs.filter((g) => g.side === side && g.speed === speed)
      const base = rate(games.filter((g) => g.result === 'Vitória').length, games.length) || 0
      const tactical = new Set<string>()
      for (const g of games) {
        for (let i = 23; i < g.steps.length - 1; i++) {
          const s = g.steps[i],
            move = g.steps[i + 1]
          if (
            own(g, i) &&
            ((s.mates?.length && !s.mates.includes(move.uci)) ||
              (g.analysis?.complete && loss(g, i) >= 200))
          )
            tactical.add(key(s.fen) + '|' + move.uci)
        }
      }
      for (const g of games) {
        const seen = new Set<string>()
        for (let i = 0; i < g.steps.length - 1; i++) {
          if (!own(g, i)) continue
          const s = g.steps[i],
            move = g.steps[i + 1],
            position = key(s.fen)
          const missed = s.mates?.length && !s.mates.includes(move.uci),
            error = !!g.analysis?.complete && loss(g, i) >= 200
          if (i > 22 && !tactical.has(position + '|' + move.uci)) continue
          const id = speed + '|' + position + '|' + move.uci
          if (seen.has(id)) continue
          seen.add(id)
          const item: Finding = buckets.get(id) ?? {
            position,
            move: move.san,
            name: speed + ' · ' + (move.book || s.book || g.opening),
            side,
            wins: 0,
            games: [],
            base,
            missed: 0,
            errors: 0,
            ci: [],
            weight: 0,
          }
          item.wins += Number(g.result === 'Vitória')
          item.games.push(g.id)
          if (missed) item.missed++
          else if (error) item.errors++
          if (missed || g.analysis?.verified?.[i]) item.training = { id: g.id, ply: String(i) }
          buckets.set(id, item)
        }
      }
    }
  const rows = [...buckets.values()]
    .filter((item) => {
      const n = item.games.length
      if (n < 2) return false
      const diff = item.base - (100 * item.wins) / n
      item.ci = wilson(item.wins, n)
      item.weight = ((item.missed * 3 + item.errors * 2 + (Math.max(diff, 0) * n) / 100) * n) / (n + 12)
      return item.errors + item.missed >= 2 || (diff >= 10 && n >= 8)
    })
    .sort((a, b) => b.weight - a.weight)
  const result: Finding[] = []
  for (const item of rows) {
    if (
      result.some((other) => {
        const common = new Set(other.games)
        return (
          item.games.filter((id) => common.has(id)).length >=
          0.8 * Math.min(item.games.length, other.games.length)
        )
      })
    )
      continue
    result.push(item)
    if (result.length === 5) break
  }
  return result
}
