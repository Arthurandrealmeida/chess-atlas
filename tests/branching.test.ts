import { it, expect } from 'vitest'
import { mapGames, layout, locate, continuations, advanceFrom } from '../src/core/graph'
import { followPosition, visibleMap } from '../src/core/mapView'
import { positionIndex, attachIndex, fingerprint } from '../src/core/positionIndex'
import { parseEntry } from '../src/core/import'
import { key } from '../src/types'

function read(line: string, opponent: string) {
  return parseEntry(
    { pgn: '[White "Atlas"]\n[Black "' + opponent + '"]\n[Result "1-0"]\n\n' + line + ' 1-0' },
    'demo',
    'Atlas',
  )
}
const common = '1.e4 e5 2.f4 d5 3.exd5 Qxd5 4.Nc3 Qd4 5.Nf3 '
const games = [read(common + 'Qb4 6.a3 Qc5', 'A'), read(common + 'Qxf4 6.d4 e4', 'B')]
const size = { width: 1200, height: 650 }

it('inclui o primeiro lance divergente das duas partidas após Qd4 e Nf3', () => {
  const graph = mapGames(games, new Set())
  expect(graph.map((g) => g.moves?.at(-1))).toEqual(['Qb4', 'Qxf4'])
  const result = layout(graph, 1, 100, size)
  expect(
    result.nodes
      .filter((n) => n.parent === key(games[0].steps[9].fen))
      .map((n) => n.san)
      .sort(),
  ).toEqual(['Qb4', 'Qxf4'])
  const qd4 = key(games[0].steps[8].fen)
  expect(locate(games, qd4)).toHaveLength(2)
  const view = followPosition(result, games, qd4, games[0].id, 8, '', new Set(), 0, 1)
  expect(view.nodes.flatMap((n) => (n.preview ? [n.preview] : [])).sort()).toEqual([
    'Nf3',
    'Qb4',
    'Qxf4',
  ])
  const after = followPosition(
    result,
    games,
    key(games[1].steps[10].fen),
    games[1].id,
    10,
    '',
    new Set(),
    0,
    1,
  )
  expect(after.nodes.some((n) => n.preview === 'd4')).toBe(true)
  expect(mapGames(games, new Set(), '', 8)[0].path).toHaveLength(9)
})
it('avança pela partida escolhida e para no fim', () => {
  const hits = locate(games, key(games[1].steps[9].fen))
  const next = advanceFrom(hits[1], continuations(hits))!
  expect(next.g.steps[next.i].san).toBe('Qxf4')
  expect(advanceFrom({ g: games[1], i: 12 }, [])).toBeUndefined()
})
it('o índice persistido mantém as repetições e confere a FEN mesmo em colisão', () => {
  const g = read('1.Nf3 Nf6 2.Ng1 Ng8 3.d4', 'A')
  const root = key(g.steps[0].fen)
  const index = positionIndex(g.steps)
  const restored = structuredClone(g)
  attachIndex(restored.steps, structuredClone(index))
  expect(locate([restored], root).map((h) => h.i)).toEqual([0, 4])
  const other = structuredClone(games[1])
  const artificial = new Uint32Array(other.steps.length * 2)
  for (let i = 0; i < other.steps.length; i++) {
    artificial[i * 2] = fingerprint(root)
    artificial[i * 2 + 1] = i
  }
  attachIndex(other.steps, artificial)
  expect(locate([other], root).map((h) => h.i)).toEqual([0])
})
it('recorta pontos fora do enquadramento, mantendo foco e curvas que cruzam a tela', () => {
  const drawing = layout(mapGames(games, new Set()), 1, 100, size)
  const [a, b] = drawing.nodes
  a.x = 0
  a.y = 325
  b.x = 1200
  b.y = 325
  const edge = { ...drawing.edges[0], path: 'M0 325C250 300 950 400 1200 325' }
  const cut = visibleMap({ ...drawing, nodes: [a, b], edges: [edge] }, [0, 0, 4], [a.key])
  expect(cut.nodes).toEqual([a])
  expect(cut.edges).toEqual([edge])
  expect(visibleMap(drawing, [0, 0, 1], []).nodes.length).toBe(drawing.nodes.length)
})
it('identifica a divisão depois de mais de 80 meios-lances mesmo com repetição de posições', () => {
  const before = games[0].steps
  const long = games.map((g) => ({
    ...g,
    steps: [...Array.from({ length: 12 }, () => before.slice(0, 8)).flat(), ...g.steps],
  }))
  const lines = mapGames(long, new Set())
  expect(lines.map((l) => l.moves?.at(-1))).toEqual(['Qb4', 'Qxf4'])
  expect(lines[0].path.length).toBeGreaterThan(80)
})
it('preserva duas ordens de lances que voltam à mesma posição', () => {
  const gs = [read('1.Nf3 Nf6 2.d4 d5 3.c4', 'A'), read('1.d4 d5 2.Nf3 Nf6 3.e3', 'B')]
  const graph = layout(mapGames(gs, new Set()))
  const target = key(gs[0].steps[4].fen)
  expect(graph.edges.filter((e) => e.b === target)).toHaveLength(2)
  expect(graph.nodes.find((n) => n.key === target)?.count).toBe(2)
})

it('deixa a linha longa avançar além da borda em vez de dobrar sobre si', () => {
  const g = read(
    '1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Ba4 Nf6 5.O-O Be7 6.Re1 b5 7.Bb3 d6 8.c3 O-O 9.h3 Na5 10.Bc2 c5 11.d4 Qc7 12.Nbd2 Re8',
    'C',
  )
  const base = layout(mapGames([g], new Set(), '', 4), 1, 55, { width: 390, height: 610 })
  const last = g.steps.length - 1
  const drawing = followPosition(base, [g], key(g.steps[last].fen), g.id, last, '', new Set(), 0, 1)
  const extra = drawing.nodes.slice(base.nodes.length)
  expect(extra).toHaveLength(last - 4)
  const radii = extra.map((p) => Math.hypot(p.x - 195, p.y - 305))
  expect(radii.at(-1)).toBeGreaterThan(610)
  expect(radii.every((r, i) => !i || r > radii[i - 1])).toBe(true)
  expect(extra.at(-1)?.label).toBe('Re8')
})
