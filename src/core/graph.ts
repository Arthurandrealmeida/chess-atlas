import { key, own, type Game } from '../types'
import { positionIndex, fingerprint, visits } from './positionIndex'
import { loss, periods } from './stats'
export { colors, layout, type Vertex } from './tree'
export type GraphGame = {
  id: string
  offset?: number
  path: string[]
  moves?: string[]
  prior?: (string | undefined)[]
  names: (string | undefined)[]
  win: boolean
  acc?: number
  errors: (number | undefined)[]
  favorite: boolean
  analyzed: boolean
}
export const graphGame = (g: Game, stars: Set<string>, depth: number, start = 0): GraphGame => {
  const steps = g.steps.slice(start, start + depth + 1)
  return {
    id: g.id,
    offset: start,
    prior: start ? g.steps.slice(0, start).map((s) => s.book) : undefined,
    path: steps.map((s) => key(s.fen)),
    moves: steps.map((s) => s.san),
    names: steps.map((s) => s.book),
    win: g.result === 'Vitória',
    acc: g.accuracy[g.side],
    errors: g.analysis ? steps.map((_, i) => (own(g, start + i) ? loss(g, start + i) : undefined)) : [],
    favorite: stars.has(g.id),
    analyzed: !!g.analysis?.complete,
  }
}
// Index the last shared position, even when two move orders transpose later.
// Each line includes the reply after that position. Following a unique line
// reveals the rest without materializing every private tail in the Worker.
export function mapGames(games: Game[], stars: Set<string>, root = '', depth?: number) {
  const refs = root
    ? locate(games, root).filter((h, i, all) => !i || all[i - 1].g !== h.g)
    : games.map((g) => ({ g, i: 0 }))
  if (depth != null || refs.length <= 1)
    return refs.map(({ g, i }) => graphGame(g, stars, depth ?? g.steps.length, i))
  const stride = refs.reduce((max, h) => Math.max(max, h.g.steps.length), 1)
  const first = new Map<number, number>(),
    collisions = new Map<string, number>()
  const ends = refs.map((h) => h.i + 1)
  for (const [game, { g, i }] of refs.entries()) {
    const index = positionIndex(g.steps)
    for (let j = 0; j < index.length; j += 2) {
      const code = index[j],
        ply = index[j + 1]
      if (ply <= i) continue
      // Keep a compact pointer to the first visit, not a second copy of every FEN.
      const offset = game * stride + ply
      let origin = first.get(code)
      if (origin == null) {
        first.set(code, offset)
        continue
      }
      const id = key(g.steps[ply].fen)
      if (id !== key(refs[Math.floor(origin / stride)].g.steps[origin % stride].fen)) {
        origin = collisions.get(id)
        if (origin == null) {
          collisions.set(id, offset)
          continue
        }
      }
      const previous = Math.floor(origin / stride)
      if (previous === game) {
        if (first.get(code) === origin) first.set(code, offset)
        else collisions.set(id, offset)
        continue
      }
      ends[previous] = Math.max(ends[previous], (origin % stride) + 1)
      ends[game] = Math.max(ends[game], ply + 1)
    }
  }
  return refs.map(({ g, i }, j) => graphGame(g, stars, ends[j] - i, i))
}
export function universeGames(games: Game[], q: Record<string, string>) {
  const ids = q.ids ? new Set(q.ids.split(',')) : undefined
  const filtered = games.filter(
    (g) =>
      (!q.start || key(g.steps[0].fen) === q.start) &&
      (!q.color || g.side === q.color) &&
      (!q.speed || g.speed === q.speed) &&
      (!q.result || q.result === g.result) &&
      (!q.rating || (g.other && g.other >= Number(q.rating))) &&
      (!ids || ids.has(g.id)),
  )
  const range = q.period ? periods(filtered, q.period).now : filtered
  return q.time ? range.slice(Math.floor((range.length * (100 - Number(q.time))) / 100)) : range
}
type Hit = { g: Game; i: number }
const positions = new WeakMap<Game[], Map<string, Hit[]>>()
export function locate(games: Game[], node: string) {
  const byNode = positions.get(games) ?? new Map<string, Hit[]>()
  const previous = byNode.get(node)
  if (previous) return previous
  const hits: Hit[] = []
  const code = fingerprint(node)
  for (const g of games) visits(g.steps, code, node, (i) => hits.push({ g, i }))
  if (byNode.size >= 24) byNode.delete(byNode.keys().next().value!)
  byNode.set(node, hits)
  positions.set(games, byNode)
  return hits
}
export const unique = (games: Game[]) => [...new Map(games.map((g) => [g.id, g])).values()]
export const record = (gs: Game[]) =>
  ['Vitória', 'Empate', 'Derrota'].map((r) => gs.filter((g) => g.result === r).length)
export function advanceFrom(hit: Hit, choices: ReturnType<typeof continuations>) {
  const source = hit.g.steps[hit.i + 1] ? hit : choices.flatMap((c) => c.refs).find((h) => h.g !== hit.g)
  return source && { g: source.g, i: source.i + 1 }
}

export function continuations(hits: ReturnType<typeof locate>) {
  const map = new Map<string, typeof hits>()
  for (const h of hits) {
    const next = h.g.steps[h.i + 1]
    if (!next) continue
    const list = map.get(next.san) ?? []
    list.push(h)
    map.set(next.san, list)
  }
  return [...map]
    .map(([move, refs]) => {
      const games = unique(refs.map((x) => x.g))
      return { move, refs, games, record: record(games), node: key(refs[0].g.steps[refs[0].i + 1].fen) }
    })
    .sort((a, b) => b.games.length - a.games.length || b.refs.length - a.refs.length)
}
