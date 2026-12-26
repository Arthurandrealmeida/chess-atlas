import { mergeGame } from '../src/core/mergeGame'
import { it, expect } from 'vitest'
import { photoUrl } from '../src/services/avatar'
import { key, type Game } from '../src/types'
import {
  centralPawns,
  comparisonBatch,
  delta,
  periods,
  precision,
  measure,
  loss,
  wilson,
} from '../src/core/stats'
import { parseEntry, termination, urlOf } from '../src/core/import'
import { position, mates } from '../src/core/chess'
import { universeGames, graphGame, layout, locate, continuations, unique } from '../src/core/graph'
import { schedule } from '../src/core/train'
import { equivalent } from '../src/core/engine'
import { csv } from '../src/services/export'
function read(m = '1.e4 e5 2.Nf3 Nc6', name = 'A') {
  return parseEntry(
    {
      pgn:
        '[White "A"]\n[Black "B"]\n[UTCDate "2026.03.15"]\n[UTCTime "01:30:00"]\n[Result "1-0"]\n\n' +
        m +
        ' 1-0',
    },
    'a',
    name,
  )
}
function make(n: number, w: number, speed: Game['speed'] = 'Blitz'): Game[] {
  const g = read()
  return Array.from({ length: n }, (_, i) => ({
    ...g,
    id: String(i),
    speed,
    result: i < w ? 'Vitória' : 'Derrota',
    side: 'black',
  }))
}
it('27/50 contra 67/100 com diferença em pontos percentuais', () => {
  const a = measure(make(50, 27), 4),
    b = measure(make(100, 67), 4)
  expect(a.value).toBe(54)
  expect(b.value).toBe(67)
  expect(delta(a.value, b.value).text).toBe('+13 p.p.')
  expect(delta(18, 12, 2)).toEqual({ text: '-6 p.p.', tone: 'up' })
  expect(delta(54.49, 54.51).text).toBe('0 p.p.')
  expect(wilson(27, 50)[0]).toBeCloseTo(40.4, 0)
})
it('empates, cobertura zero e ratings ausentes', () => {
  const g = read(undefined, 'B')
  expect(measure([{ ...g, result: 'Empate' }], 4).value).toBe(0)
  expect(g.rating).toBeUndefined()
  expect(measure([], 4).value).toBeUndefined()
  expect(measure([g], 0).coverage).toBe(0)
  expect(measure([g], 3).value).toBeUndefined()
  expect(precision([{ ...g, accuracy: { black: 80 } }, g, { ...g, accuracy: { black: 90 } }])).toBe(85)
})
it('a aparente melhora desaparece ao separar por ritmo', () => {
  const a = [...make(80, 16), ...make(20, 16, 'Rápidas')],
    b = [...make(20, 4), ...make(80, 64, 'Rápidas')]
  expect(measure(b, 4).value).toBeGreaterThan(measure(a, 4).value!)
  for (const pool of ['Rápidas', 'Blitz'])
    expect(
      measure(
        b.filter((g) => g.speed === pool),
        4,
      ).value,
    ).toEqual(
      measure(
        a.filter((g) => g.speed === pool),
        4,
      ).value,
    )
})
it('período civil local e UTC, inclusive vazio', () => {
  const g = read()
  expect(g.date).toBe(Date.UTC(2026, 2, 15, 1, 30))
  expect(periods([g], '7', g.date).now).toHaveLength(1)
  expect(periods([g], '2026-03-18_2026-03-25').before).toHaveLength(1)
  expect(periods([g], '7', g.date + 86400000 * 15).now).toHaveLength(0)
})
it('tempo confirmado e exclusões', () => {
  expect(termination('timeout', 'Derrota')).toBe(true)
  expect(termination('A won on time', 'Vitória')).toBe(false)
  expect(termination('timeout vs insufficient', 'Empate')).toBeUndefined()
  expect(termination('disconnected', 'Derrota')).toBeUndefined()
  expect(termination('resigned', 'Derrota')).toBe(false)
})
it('múltiplos mates em um contam um turno', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/R3R1K1 w - - 0 1'
  expect(mates(position(fen))).toEqual(expect.arrayContaining(['a1a8', 'e1e8']))
  const g = parseEntry(
    { pgn: '[FEN "' + fen + '"]\n[White "A"]\n[Result "1-0"]\n\n1.Re8# 1-0' },
    'p',
    'A',
  )
  expect(measure([g], 3).N).toBe(1)
  expect(measure([g], 3).n).toBe(1)
})
it('análise por lado e cobertura de decisões consecutivas', () => {
  const gs = make(1, 1)
  const g = gs[0]
  g.analysis = {
    config: 'x',
    complete: true,
    points: {
      1: { cp: -230, pv: [], depth: 8 },
      2: { cp: 10, pv: [], depth: 8 },
      3: { cp: -280, pv: [], depth: 8 },
    },
  }
  expect(loss(g, 1)).toBe(240)
  expect(measure(gs, 0).n).toBe(1)
  expect(measure(gs, 0, 200, 'outra').value).toBeUndefined()
  expect(measure([{ ...g, side: 'white' }], 0).N).toBe(0)
  expect(equivalent(g.analysis.points[1], { cp: -210, pv: [], depth: 8 }, 'black')).toBe(true)
  expect(equivalent({ mate: 2, pv: [], depth: 10 }, { cp: 900, pv: [], depth: 11 }, 'white')).toBe(false)
})
it('visitas, transposições, caminhos e lista de jogos distintos', () => {
  const gs = [read('1.Nf3 d5 2.d4 Nf6'), read('1.d4 Nf6 2.Nf3 d5'), read('1.Nf3 Nf6 2.Ng1 Ng8 3.Nf3')]
  const graph = layout(gs.map((g) => graphGame(g, new Set(), 12)))
  const k = key(gs[0].steps[4].fen),
    r = graph.nodes.find((n) => n.key === key(gs[0].steps[0].fen))!
  expect(graph.edges.filter((e) => e.b === k)).toHaveLength(2)
  expect(r.visits).toBe(4)
  expect(r.count).toBe(3)
  const hits = locate(gs, r.key)
  expect(unique(hits.map((x) => x.g))).toHaveLength(r.count)
  expect(continuations(hits)[0].games).toHaveLength(2)
  expect(locate(gs, k).map((h) => h.i)).toEqual([4, 4])
})
it('enriquecimento posterior preserva avaliação e ignora URL alheia', () => {
  const g = read()
  const a = mergeGame(g, { ...g, accuracy: { white: 82 } })
  expect(mergeGame(a, g).accuracy.white).toBe(82)
  expect(urlOf('https://malicious.com/game/live/123')).toBeUndefined()
  expect(urlOf('https://www.chess.com/game/live/123?x')).toBe('https://www.chess.com/game/live/123')
  expect(csv([{ ...g, opponent: '=1+1' }])).toContain("'=1+1")
})
it('agenda em 1, 3, 7, 14 e 30 dias', () => {
  expect(schedule(3, false, 0).due).toBe(86400000)
  expect([0, 1, 2, 3, 4].map((n) => schedule(n, true, 0).due / 86400000)).toEqual([3, 7, 14, 30, 30])
})
it('histórico inteiro ordena datas e distingue zero de ausência de casos', () => {
  const g = make(6, 2).map((g, i) => ({ ...g, date: i ? i : 0 }))
  const { before, now } = periods(g, 'all')
  expect(before.map((g) => g.date)).toEqual([2, 1])
  expect(now.map((g) => g.date)).toEqual([5, 4, 3])
  expect(measure(before, 4)).toMatchObject({ n: 1, N: 2, value: 50 })
  expect(measure(now, 4)).toMatchObject({ n: 0, N: 3, value: 0 })
  expect(measure(before, 5).value).toBeUndefined()
  expect(periods(g.slice(0, 2), 'all').before).toHaveLength(0)
})
it('o lote intercala Antes e Agora e exclui análises completas equivalentes', () => {
  const gs = make(40, 8)
  const batch = comparisonBatch(gs.slice(20), gs.slice(0, 20), 'x')
  expect(batch.games.slice(0, 4).map((g) => g.id)).toEqual(['21', '1', '23', '3'])
  expect(batch.games).toHaveLength(20)
  gs[0].analysis = { complete: true, config: 'x', points: {} }
  expect(comparisonBatch(gs.slice(38), gs.slice(0, 2), 'x').games.map((g) => g.id)).toEqual([
    '38',
    '1',
    '39',
  ])
})
it('o relógio anterior à decisão separa pressão e tempo normal', () => {
  const g = read()
  const p = (cp: number) => ({ cp, depth: 10, pv: [] })
  g.analysis = { config: 'x', complete: true, points: { 2: p(245), 3: p(0) } }
  expect(measure([g], 21).N).toBe(0)
  g.steps[1].clock = 29
  expect(measure([g], 21)).toMatchObject({ N: 1, n: 1 })
  g.steps[1].clock = 30
  expect(measure([g], 21).value).toBeUndefined()
  expect(measure([g], 22).value).toBe(100)
  expect(measure([{ ...g, speed: 'Diárias' }], 22).N).toBe(0)
})
it('um ramo preserva os índices e as restrições do universo', () => {
  const gs = make(6, 4).map((g, i) => ({ ...g, other: 1150 + i * 50 }))
  const filtered = universeGames(gs, {
    rating: '1200',
    result: 'Vitória',
    time: '100',
    speed: 'Blitz',
    color: 'black',
  })
  expect(filtered.map((g) => g.id)).toEqual(['1', '2', '3'])
  const graph = layout(filtered.map((g) => graphGame(g, new Set(), 2, 2)))
  expect(graph.nodes.find((n) => n.depth === 0)?.ply).toBe(2)
  expect(locate(filtered, graph.nodes.find((n) => n.depth === 1)!.key)).toHaveLength(3)
})
it('reconhece o término do adversário na importação pública sem cabeçalho', () => {
  const g = parseEntry(
    { pgn: read().pgn, extra: { white: { result: 'win' }, black: { result: 'timeout' } } },
    'a',
    'A',
  )
  expect(g.timeout).toBe(false)
  expect(measure([g], 2)).toMatchObject({ N: 1, n: 0 })
})
it('o indicador central ignora peões de flanco', () => {
  expect(centralPawns('8/8/8/p2pp2p/P2PP2P/8/8/8 w - - 0 1')).toBe(4)
  expect(centralPawns('8/8/8/p6p/P6P/8/8/8 w - - 0 1')).toBe(0)
})
it('fotos aceitam apenas imagens públicas em origem reconhecida', () => {
  const url = 'https://images.chesscomfiles.com/uploads/v1/user/avatar.jpg'
  expect(photoUrl(url)).toBe(url)
  expect(photoUrl('http://images.chesscomfiles.com/img.png')).toBeUndefined()
  expect(photoUrl('https://images.chesscomfiles.com.evil.test/img.jpg')).toBeUndefined()
  expect(photoUrl('https://x@images.chesscomfiles.com/img.jpg')).toBeUndefined()
  expect(photoUrl()).toBeUndefined()
})
