import { Chess, type Move, type Color } from 'chessops'
import { castlingSide } from 'chessops/chess'
import { makeFen, parseFen } from 'chessops/fen'
import { makeSan, parseSan } from 'chessops/san'
import { kingCastlesTo, makeUci, parseUci } from 'chessops/util'
export const position = (fen: string) => Chess.fromSetup(parseFen(fen).unwrap()).unwrap()
export const fenOf = (p: Chess) => makeFen(p.toSetup())
export function uci(p: Chess, m: Move) {
  const c = castlingSide(p, m)
  return makeUci(c && 'from' in m ? { from: m.from, to: kingCastlesTo(p.turn, c) } : m)
}
export function legal(p: Chess) {
  const result: string[] = []
  for (const [from, dests] of p.allDests())
    for (const to of dests) {
      if (p.board.pawn.has(from) && (to < 8 || to >= 56))
        for (const promotion of ['queen', 'rook', 'bishop', 'knight'] as const)
          result.push(makeUci({ from, to, promotion }))
      else result.push(uci(p, { from, to }))
    }
  return result
}
export function mates(p: Chess) {
  const res: string[] = []
  for (const m of legal(p)) {
    const q = p.clone()
    q.play(parseUci(m)!)
    if (q.isCheckmate()) res.push(m)
  }
  return res
}
export function material(p: Chess, s: Color) {
  const value = (c: Color) =>
    ['pawn', 'knight', 'bishop', 'rook', 'queen'].reduce(
      (v, r, i) =>
        v +
        p.board.pieces(c, r as 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen').size() *
          [1, 3, 3, 5, 9][i],
      0,
    )
  const w = value('white'),
    b = value('black')
  return { material: s === 'white' ? w - b : b - w, end: w + b - p.board.pawn.size() <= 13 }
}
export function line(fen: string, moves: string[]) {
  const p = position(fen),
    sans: string[] = [],
    ucis: string[] = []
  for (const m of moves) {
    const move = parseUci(m) ?? parseSan(p, m)
    if (!move || !p.isLegal(move)) throw Error('Lance ilegal: ' + m)
    sans.push(makeSan(p, move))
    ucis.push(uci(p, move))
    p.play(move)
  }
  return { fen: fenOf(p), sans, ucis }
}
