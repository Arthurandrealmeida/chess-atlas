import { book } from './openings'
import type { Entry } from '../types'
const lines = Object.values(book)
const main = [
  'Sicilian Defense',
  'Italian Game',
  'English Opening',
  'French Defense',
  "Queen's Gambit",
  'Sicilian Defense',
  'Italian Game',
  'Sicilian Defense',
  'French Defense',
  "Queen's Gambit",
]
const names = [
  'Norte64',
  'LunaChess',
  'Pedro_R',
  'CavaloAzul',
  'DamaSol',
  'Marco89',
  'Rui77',
  'Rosa',
  'Sol23',
  'Gabi',
]
export function demo(n = 320): Entry[] {
  const sets = main.map((name) =>
    lines.filter((l) => l[1].startsWith(name) && l[2].split(' ').length > 6 && !l[2].includes('#')),
  )
  let seed = 19
  const ratings: Record<string, number> = { rapid: 1284, blitz: 1120, bullet: 1040 }
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  return Array.from({ length: n }, (_, i) => {
    const day = new Date()
    day.setDate(day.getDate() - Math.floor(i / 3))
    day.setHours(18 - (i % 3), 20, 0, 0)
    const d = day.toISOString(),
      j = i % 10
    const ending = i % 8 === 7,
      special = i % 13 === 6 || i % 19 === 11 || ending
    const w = i % 4 < 2 || special,
      success = rand() < (i < 90 ? 0.6 : 0.45),
      draw = rand() < 0.12
    const result = draw ? '1/2-1/2' : success === w ? '1-0' : '0-1'
    const other = i % 7 === 0 || i === 6 ? 'Norte64' : names[j],
      set = sets[j]
    const column = (i + 3) % 5,
      file = 'abcde'[column]
    const fen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1'.replace(
      '4R1K1',
      '01234'[column].replace('0', '') + 'R' + (5 - column) + 'K1',
    )
    const moves = ending
      ? 'R' + file + '3 h5 R' + file + '7 g6'
      : special
        ? success && !draw && i !== 6
          ? 'R' + file + '8#'
          : 'R' + file + '3 h6'
        : set[Math.floor(rand() * set.length)][2]
    const tc = i % 9 === 8 ? '180' : i % 11 === 9 ? '60' : i % 3 === 2 ? '900' : '600'
    const pool = tc === '180' ? 'blitz' : tc === '60' ? 'bullet' : 'rapid'
    const rating = ratings[pool],
      opp = rating + Math.floor(rand() * 200) - 100
    ratings[pool] = Math.max(
      600,
      Math.min(2400, rating + (draw ? 0 : success ? -(5 + (i % 6)) : 5 + (i % 6))),
    )
    const tags: Record<string, string> = {
      Event: 'Rated Atlas ' + i,
      White: w ? 'Atlas' : other,
      Black: w ? other : 'Atlas',
      UTCDate: d.slice(0, 10).replaceAll('-', '.'),
      UTCTime: d.slice(11, 19),
      WhiteElo: String(w ? rating : opp),
      BlackElo: String(w ? opp : rating),
      TimeControl: tc,
      Result: result,
      Termination: moves.includes('#')
        ? 'Checkmate'
        : draw
          ? 'Draw by agreement'
          : rand() < 0.2
            ? 'Time forfeit'
            : 'Resignation',
    }
    if (special) {
      tags.SetUp = '1'
      tags.FEN = ending ? fen.replace('5ppp/8', '5pp1/7p') : fen
    }
    return {
      pgn:
        Object.entries(tags)
          .map(([k, v]) => '[' + k + ' "' + v + '"]')
          .join('\n') +
        '\n\n1. ' +
        moves +
        ' ' +
        result,
    }
  })
}
