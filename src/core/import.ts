import { Chess, type Color } from 'chessops'
import { parsePgn, parseComment, makePgn, emptyHeaders } from 'chessops/pgn'
import { makeSan, parseSan } from 'chessops/san'
import { fenOf, material, mates, position, uci } from './chess'
import { key, type Entry, type Game, type Speed, type Step } from '../types'
import { book } from './openings'
const names: Record<string, string> = {
  "King's Knight Opening": 'Cavalo do Rei',
  "King's Knight Game": 'Cavalo do Rei',
  "Queen's Gambit Declined": 'Gambito da Dama',
  'Sicilian Defense': 'Siciliana',
  'Italian Game': 'Italiana',
  'French Defense': 'Francesa',
  "Queen's Gambit": 'Gambito da Dama',
  'English Opening': 'Inglesa',
  'Caro-Kann Defense': 'Caro-Kann',
  'Scandinavian Defense': 'Escandinava',
  'Ruy Lopez': 'Espanhola',
  "King's Pawn Game": 'Peão do Rei',
  "King's Pawn Opening": 'Peão do Rei',
  "Queen's Pawn Game": 'Peão da Dama',
  'Indian Defense': 'Índia',
  "King's Indian Defense": 'Índia do Rei',
  "Queen's Indian Defense": 'Índia da Dama',
  "King's Gambit": 'Gambito do Rei',
  'Réti Opening': 'Réti',
  'Zukertort Opening': 'Zukertort',
  'Scotch Game': 'Escocesa',
  'Vienna Game': 'Viena',
  'Slav Defense': 'Eslava',
  'Pirc Defense': 'Pirc',
  'Modern Defense': 'Defesa Moderna',
  'Dutch Defense': 'Holandesa',
  'Russian Game': 'Russa',
  "Bishop's Opening": 'Abertura do Bispo',
  'Four Knights Game': 'Quatro Cavalos',
  'Nimzo-Indian Defense': 'Nimzoíndia',
  'Philidor Defense': 'Philidor',
  'London System': 'Sistema Londres',
  'Hungarian Opening': 'Húngara',
  'Alekhine Defense': 'Alekhine',
}
function family(t: string) {
  const title = t.split(':')[0]
  return (
    names[title] ??
    (title.startsWith("Queen's Gambit")
      ? 'Gambito da Dama'
      : title
          .replace(/ Defense$/, '')
          .replace(/ Opening$/, '')
          .replace(/ Game$/, ''))
  )
}
export function urlOf(url = '') {
  const match = url.match(
    /^https:\/\/(?:www\.)?chess\.com\/(?:[a-z]{2}\/)?(?:game\/(live|daily)|(live|daily)\/game)\/(\d+)(?:[?#/].*)?$/i,
  )
  if (!match) return
  const [, kind, legacyKind, id] = match
  return 'https://www.chess.com/game/' + (kind || legacyKind).toLowerCase() + '/' + id
}

export function speedOf(tc: string, kind = ''): Speed {
  if (kind === 'daily' || tc.includes('/')) return 'Diárias'
  if (kind === 'rapid') return 'Rápidas'
  if (kind === 'blitz') return 'Blitz'
  if (kind === 'bullet') return 'Bullet'
  const [base, inc] = tc.split('+').map(Number),
    t = base + 40 * (inc || 0)
  return !t ? 'Sem ritmo' : t < 180 ? 'Bullet' : t < 600 ? 'Blitz' : t < 3600 ? 'Rápidas' : 'Clássicas'
}
export function termination(s: string, result: string) {
  if (/insufficient|insuficiente|disconnect|desconex|interromp|abandon(e|ed) game/i.test(s)) return
  if (/timeout|time forfeit|on time|por tempo|flag fell|time expired/i.test(s))
    return result === 'Derrota'
  if (
    /resign|abandon|desist|checkmate|xeque.mate|agreed|repetition|repeti|stalemate|draw|empate|agreement|50.move|^win$|^normal$|^lose$/i.test(
      s,
    )
  )
    return false
}
const num = (x?: string) => (Number(x) > 0 && Number.isFinite(Number(x)) ? Number(x) : undefined)
function signature(text: string) {
  let a = 2166136261,
    b = 7
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619)
    b = (Math.imul(b, 31) + text.charCodeAt(i)) | 0
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}
const cache = new Map<string, string[]>()
export function parseEntry(
  { pgn, extra: e }: Entry,
  profile: string,
  name: string,
  force?: Color,
): Game {
  if (!pgn || pgn.length > 350000) throw Error('PGN ausente ou maior que 350 kB por partida')
  const body = pgn.replace(/^\s*\[[^\n]*\]\s*$/gm, '').replace(/\{[^}]*\}|;[^\n]*/g, '')
  if (/[{}]/.test(body)) throw Error('Comentário incompleto')
  let depth = 0
  for (const char of body) {
    if (char === '(') depth++
    if (char === ')') depth--
    if (depth < 0 || depth > 48) throw Error('Variação inválida ou muito profunda')
  }
  if (depth) throw Error('Variação incompleta')
  const parsed = parsePgn(pgn, emptyHeaders)
  if (parsed.length !== 1) throw Error('PGN inválido ou múltiplo')
  const game = parsed[0],
    h = (k: string) => game.headers.get(k)?.trim() || ''
  if (
    (e?.rules && e.rules !== 'chess') ||
    !/^($|standard|normal|chess|classical)$/i.test(h('Variant')) ||
    /chess960|bughouse|crazyhouse|threecheck/i.test(h('Event'))
  )
    throw Error('Variante excluída')
  const white = h('White') || '?',
    black = h('Black') || '?',
    who = name.trim().toLowerCase()
  const side =
    force ?? (white.toLowerCase() === who ? 'white' : black.toLowerCase() === who ? 'black' : undefined)
  if (!side) throw Error('Jogador ausente. Confira o nome ou escolha a cor.')
  const resultTag = h('Result')
  const declared = pgn.match(/^\[Result\s+"([^"]+)"\]/m)?.[1]
  if (declared && declared !== resultTag) throw Error('Resultado divergente')
  if (!['1-0', '0-1', '1/2-1/2'].includes(resultTag) || /\*\s*$/.test(pgn))
    throw Error('Partida sem resultado final')
  const result = resultTag.includes('/')
    ? 'Empate'
    : (side === 'white') === (resultTag === '1-0')
      ? 'Vitória'
      : 'Derrota'
  const dateTag = h('UTCDate') || h('Date'),
    clock = h('UTCTime') || h('StartTime') || h('Time')
  const date = e?.end_time
    ? e.end_time * 1000
    : Date.parse(
        dateTag.replaceAll('.', '-') +
          'T' +
          (clock || '12:00:00') +
          (h('UTCDate') || h('UTCTime') ? 'Z' : ''),
      ) || 0
  const seconds = (t: string) => t.split(':').reduce((s, n) => 60 * s + Number(n), 0)
  const duration =
    e?.start_time && e.end_time
      ? e.end_time - e.start_time
      : h('StartTime') && h('EndTime')
        ? (seconds(h('EndTime')) - seconds(h('StartTime')) + 86400) % 86400
        : undefined
  const url = urlOf(e?.url || h('Link') || h('Site')),
    tc = h('TimeControl')
  const pos = h('FEN') ? position(h('FEN')) : Chess.default(),
    steps: Step[] = []
  let opening = h('Opening') || 'Sem classificação',
    eco = h('ECO'),
    exit = 0,
    line = ''
  function add(san = '', move = '', comments?: string[]) {
    const fen = fenOf(pos),
      match = book[key(fen)]
    if (match) {
      opening = family(match[1])
      line = match[1]
      eco = match[0]
      exit = steps.length
    }
    const c = parseComment(comments?.join(' ') || ''),
      v = c.evaluation
    steps.push({
      san,
      uci: move,
      fen,
      book: match ? family(match[1]) : undefined,
      ...material(pos, side!),
      clock: c.clock,
      comment: c.text || undefined,
      eval: v ? ('mate' in v ? '#' + v.mate : String(v.pawns)) : undefined,
    })
  }
  add()
  for (const n of game.moves.mainline()) {
    if (steps.length > 800) throw Error('Mais de 800 meios-lances')
    const m = parseSan(pos, n.san)
    if (!m || !pos.isLegal(m)) throw Error('Lance ilegal ' + n.san)
    const san = makeSan(pos, m),
      move = uci(pos, m)
    if (pos.turn === side) {
      const id = key(steps.at(-1)!.fen)
      let solutions = cache.get(id)
      if (!solutions) {
        solutions = mates(pos)
        if (cache.size > 50000) cache.clear()
        cache.set(id, solutions)
      }
      if (solutions.length) steps.at(-1)!.mates = solutions
    }
    pos.play(m)
    add(san, move, n.comments)
  }
  if (steps.length === 1) throw Error('Sem lances legais')
  if (pos.isCheckmate() && resultTag !== (pos.turn === 'white' ? '0-1' : '1-0'))
    throw Error('Resultado incompatível com mate')
  const end =
    e?.[side]?.result && e[side]?.result !== 'win'
      ? e[side]!.result!
      : h('Termination') ||
        (pos.isCheckmate()
          ? 'Xeque-mate'
          : e?.[side]?.result === 'win'
            ? e[side === 'white' ? 'black' : 'white']?.result || 'win'
            : '')
  const accuracy: Game['accuracy'] = {}
  for (const color of ['white', 'black'] as const) {
    const x = h(color === 'white' ? 'WhiteAccuracy' : 'BlackAccuracy'),
      v = e?.accuracies?.[color] ?? (x ? Number(x) : undefined)
    if (v != null && v >= 0 && v <= 100) accuracy[color] = v
  }

  const token = signature(
    JSON.stringify([
      white,
      black,
      dateTag,
      clock,
      h('Round'),
      h('Site'),
      h('Event'),
      tc,
      resultTag,
      steps[0].fen,
      steps.map((s) => s.uci),
    ]),
  )
  const id = profile + ':' + (url?.split('/').slice(-2).join('-') || token)
  const w = side === 'white',
    rated =
      e?.rated ??
      (/unrated|casual|amistos/i.test(h('Event'))
        ? false
        : /\brated\b/i.test(h('Event'))
          ? true
          : undefined)
  return {
    id,
    profile,
    url,
    source: profile === 'demo' ? 'Demonstração' : e ? 'Chess.com' : 'PGN',
    date,
    timed: !!(clock || e?.end_time),
    speed: speedOf(tc, e?.time_class),
    tc,
    duration: Number.isFinite(duration) ? duration : undefined,
    end,
    timeout: termination(end, result),
    result,
    side,
    opponent: w ? black : white,
    white,
    black,
    rating: num(h(w ? 'WhiteElo' : 'BlackElo')),
    other: num(h(w ? 'BlackElo' : 'WhiteElo')),
    rated,
    bot: /\bbot\b|computer|engine/i.test(
      [h('WhiteTitle'), h('BlackTitle'), h('Event'), h('WhiteType'), h('BlackType')].join(' '),
    ),
    pgn,
    steps,
    eco,
    opening,
    line,
    exit,
    accuracy,
    accuracySource: e?.accuracies ? 'Chess.com' : 'PGN',
    version: 1,
  }
}
export function splitPGN(text: string) {
  if (text.length > 32e6) throw Error('Limite de 32 MB por arquivo')
  const result: Entry[] = []
  for (const block of text.trim().split(/\r?\n(?=[ \t]*\[Event\s+")/i)) {
    try {
      const games = parsePgn(block, emptyHeaders)
      if (games.length > 1) result.push(...games.map((g) => ({ pgn: makePgn(g) })))
      else result.push({ pgn: block.trim() })
    } catch {
      result.push({ pgn: block })
    }
  }
  return result
}
