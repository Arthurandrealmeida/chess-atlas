import { mergeGame } from '../src/core/mergeGame'
import { describe, expect, it } from 'vitest'
import { parseEntry, splitPGN } from '../src/core/import'
import { demo } from '../src/core/demo'
import { key } from '../src/types'
import { line } from '../src/core/chess'
const entry = (moves: string, tags = '') => ({
  pgn: '[White "A"]\n[Black "B"]\n[Result "1-0"]\n' + tags + '\n\n' + moves + ' 1-0',
})
const read = (m: string, h = '') => parseEntry(entry(m, h), 'test', 'A')
describe('PGN', () => {
  it('demonstração legal e reproduzível', () => {
    const games = demo().map((e) => parseEntry(e, 'demo', 'Atlas'))
    expect(games[6].steps[0].mates?.length).toBeGreaterThan(0)
    expect(new Set(games.map((g) => g.id)).size).toBe(games.length)
  })
  it('normaliza transposições', () =>
    expect(key(read('1.Nf3 d5 2.d4 Nf6').steps[4].fen)).toBe(
      key(read('1.d4 Nf6 2.Nf3 d5').steps[4].fen),
    ))
  it('preserva anotações, roque, relógio e variantes', () => {
    const g = read('1.e4 {[%clk 0:09:59]} (1.d4) e5 2.Nf3 Nc6 3.Bc4 Nf6 4.O-O')
    expect(g.steps[1].clock).toBe(599)
    expect(g.steps[7].uci).toBe('e1g1')
    expect(line(g.steps[6].fen, ['e1g1']).fen).toBe(g.steps[7].fen)
  })
  it('aceita en passant e promoção', () => {
    expect(read('1.e4 a6 2.e5 d5 3.exd6').steps[5].san).toBe('exd6')
    expect(read('1.a8=Q+', '[SetUp "1"]\n[FEN "4k3/P7/8/8/8/8/8/4K3 w - - 0 1"]').steps[1].uci).toBe(
      'a7a8q',
    )
  })
  it('não anexa a uma partida divergente', () => {
    expect(() => mergeGame(read('1.e4'), read('1.d4'))).toThrow()
    expect(read('1.e4').id).not.toBe(read('1.e4', '[Round "2"]').id)
  })
  it('isola PGNs parciais', () => {
    expect(
      splitPGN(
        demo(4)
          .map((e) => e.pgn)
          .join('\n\n'),
      ),
    ).toHaveLength(4)
    expect(() => parseEntry({ pgn: '1.e4 *' }, 't', 'A', 'white')).toThrow()
  })
})
