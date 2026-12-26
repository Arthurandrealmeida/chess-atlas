import { average, fmt, own, rate, type Game, type Score } from '../types'
export const metrics = [
  [
    'Vantagens convertidas em vitória',
    'Vitórias após vantagem estável em duas decisões próprias seguidas. Exige análise local completa no mesmo orçamento.',
  ],
  [
    'Vitórias em finais',
    'Vitórias quando restam até 13 pontos em peças dos dois lados, sem contar reis e peões. Dama vale 9, torre 5, bispo ou cavalo 3.',
  ],
  ['Derrotas por tempo', 'Perdas confirmadas no relógio sobre partidas com término identificado.'],
  [
    'Mates em um aproveitados',
    'Turnos com mate executado entre os que permitiam pelo menos um mate legal.',
  ],
  ['Vitórias de pretas', 'Vitórias sobre todas as partidas de pretas, incluindo empates no total.'],
  ['Vitórias de brancas', 'Vitórias sobre todas as partidas de brancas.'],
  [
    'Vantagem material convertida',
    'Vitórias após pelo menos dois pontos materiais a mais em dois turnos próprios seguidos.',
  ],
  [
    'Recuperação em desvantagem',
    'Vitórias após duas decisões com desvantagem estável na análise local.',
  ],
  [
    'Erros graves por partida',
    'Quedas de ao menos dois peões na avaliação ou perda de mate forçado por partida analisada.',
  ],
  [
    'Erros punidos',
    'Erros graves do adversário após os quais você manteve a vantagem obtida, com tolerância de meio peão.',
  ],
  [
    'Erros defensivos',
    'Decisões em desvantagem com nova perda de pelo menos dois peões, por decisão em desvantagem.',
  ],
  [
    'Peças sem compensação aparente',
    'Queda material de pelo menos três pontos que persiste por dois lances e coincide com erro grave. Estimativa por partida.',
  ],
  [
    'Possíveis sacrifícios aproveitados',
    'Vitórias após entrega persistente de material preservando a avaliação. Estimativa sem inferir intenção.',
  ],
  [
    'Sob pressão de tempo',
    'Partidas com relógios em que você ficou abaixo de 30 segundos. Exclui diárias.',
  ],
  [
    'Ataques com cheque mantidos',
    'Cheques que preservam a avaliação com tolerância de meio peão. Estimativa, sem inferir intenção.',
  ],
  ['Oportunidades desperdiçadas', 'Partidas em que uma vantagem estável não terminou em vitória.'],
  ['Recuperação após erro', 'Partidas com erro grave em que você evitou a derrota.'],
  ['Vitórias', 'Vitórias sobre todas as partidas.'],
  ['Erros na abertura', 'Erros graves por decisão até o lance 10, exceto finais.'],
  ['Erros no meio-jogo', 'Erros graves por decisão depois do lance 10, exceto finais.'],
  ['Erros nos finais', 'Erros graves por decisão no final de material reduzido.'],
  [
    'Erros com menos de 30 segundos',
    'Erros graves por decisão quando o relógio após seu lance anterior indicava menos de 30 segundos. Exclui diárias e relógios ausentes.',
  ],
  [
    'Erros com 30 segundos ou mais',
    'Erros graves por decisão com pelo menos 30 segundos no relógio após seu lance anterior. Exclui diárias e relógios ausentes.',
  ],
]
export const lower = [2, 8, 10, 11, 13, 15, 18, 19, 20, 21, 22],
  perGame = [8, 11]
export const needsEngine = [0, 7, 8, 9, 10, 11, 12, 14, 15, 16, 18, 19, 20, 21, 22]
export function delta(a?: number, b?: number, id = 0) {
  if (a == null || b == null) return { text: '—', tone: '' }
  const d = b - a,
    n = Number(d.toFixed(perGame.includes(id) ? 2 : 1))
  return {
    text: (n > 0 ? '+' : '') + fmt(n, 2) + (perGame.includes(id) ? '' : ' p.p.'),
    tone: !n ? '' : n > 0 !== lower.includes(id) ? 'up' : 'down',
  }
}
export function centralPawns(fen: string) {
  return fen
    .split(' ')[0]
    .split('/')
    .slice(3, 5)
    .reduce((n, row) => {
      const center = row.replace(/[1-8]/g, (x) => '.'.repeat(Number(x))).slice(3, 5)
      return n + (center.match(/[pP]/g)?.length || 0)
    }, 0)
}
export function whiteScore(s?: Score) {
  return s?.cp != null ? s.cp : s?.mate != null ? Math.sign(s.mate) * 100000 : undefined
}
export function relative(g: Game, i: number) {
  const s = whiteScore(g.analysis?.points[i])
  return s == null ? undefined : s * (g.side === 'white' ? 1 : -1)
}
export const loss = (g: Game, i: number) => {
  const a = relative(g, i),
    b = relative(g, i + 1)
  if (a == null || b == null) return 0
  return (a - b) * (own(g, i) ? 1 : -1)
}
export type Case = { g: Game; i: number; yes: boolean }
// Sandwich variance with individual games as clusters.
export function groupedInterval(cases: Case[]) {
  const games = new Map<string, [number, number]>()
  for (const c of cases) {
    const values = games.get(c.g.id) ?? [0, 0]
    values[0] += Number(c.yes)
    values[1]++
    games.set(c.g.id, values)
  }
  if (games.size < 10) return
  const p = cases.filter((x) => x.yes).length / cases.length
  const sum = [...games.values()].reduce((v, [wins, n]) => v + (wins - p * n) ** 2, 0)
  if (!sum) return
  const margin = (1.96 * Math.sqrt((sum * games.size) / (games.size - 1))) / cases.length
  return [100 * Math.max(0, p - margin), 100 * Math.min(1, p + margin)]
}
export function comparisonBatch(before: Game[], now: Game[], mode: string, limit = 10) {
  function pending(gs: Game[]) {
    const left = gs.filter((g) => !g.analysis?.complete || g.analysis.config !== mode)
    const n = Math.min(limit, left.length)
    return Array.from({ length: n }, (_, j) => left[Math.floor(((j + 0.5) * left.length) / n)])
  }
  const a = pending(before),
    b = pending(now)
  const games: Game[] = []
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) games.push(a[i])
    if (b[i]) games.push(b[i])
  }
  return { games, older: a.length, newer: b.length }
}
export function measure(games: Game[], id: number, threshold = 200, config?: string) {
  const cases: Case[] = []
  let coverage = 0
  for (const g of games) {
    if (needsEngine.includes(id) && (!g.analysis?.complete || (config && g.analysis.config !== config)))
      continue
    const win = g.result === 'Vitória',
      s = g.steps
    const add = (i: number, yes = win) => {
      cases.push({ g, i, yes })
    }
    if (
      (id === 21 || id === 22) &&
      (g.speed === 'Diárias' ||
        !s.some((x, i) => i > 0 && i + 2 < s.length && x.clock != null && own(g, i - 1)))
    )
      continue
    const eligible =
      id === 2
        ? g.timeout != null
        : id === 13
          ? g.speed !== 'Diárias' && s.some((x, i) => i && x.clock != null && own(g, i - 1))
          : true
    if (!eligible) continue
    coverage++
    if (id === 17 || (id === 4 && g.side === 'black') || (id === 5 && g.side === 'white')) add(0)
    if (id === 2) add(s.length - 1, g.timeout === true)
    if (id === 1) {
      const i = s.findIndex((x) => x.end)
      if (i >= 0) add(i)
    }
    if (id === 13) {
      const i = s.findIndex((x, i) => i > 0 && own(g, i - 1) && x.clock != null && x.clock < 30)
      add(Math.max(0, i), i >= 0)
    }
    if ([1, 2, 4, 5, 13, 17].includes(id)) continue
    for (let i = 0; i < s.length - 1; i++) {
      if (id === 3 && !s[i].mates?.length) continue
      if (!own(g, i)) continue
      const a = s[i],
        b = s[i + 1]
      if (id === 3) {
        if (a.mates?.length) add(i, a.mates.includes(b.uci))
        continue
      }
      if ([0, 6, 7, 15].includes(id) && i >= 2) {
        const ok = (j: number) =>
          id === 6 ? s[j].material >= 2 : (relative(g, j) ?? 0) * (id === 7 ? -1 : 1) >= threshold
        if (ok(i) && ok(i - 2)) {
          add(i, id === 15 ? !win : win)
          break
        }
      }
      if (id === 0 || id === 6 || id === 7 || id === 15) continue
      const drop = loss(g, i),
        bad = drop >= 200
      if ((id === 21 || id === 22) && i >= 2) {
        const seconds = s[i - 1].clock
        if (seconds != null && seconds < 30 === (id === 21)) add(i, bad)
      }
      if (id === 8 && bad) add(i, true)
      if (id === 9 && i && loss(g, i - 1) >= 200) add(i, drop <= 50)
      if (id === 10 && (relative(g, i) ?? 0) < 0) add(i, bad)
      if (
        (id === 11 || id === 12) &&
        s[i + 3] &&
        [2, 3].every((k) => s[i + k].material <= a.material - 3)
      ) {
        if (id === 11 && bad) add(i, true)
        if (id === 12 && drop <= 50) {
          add(i)
          break
        }
      }
      if (id === 14 && /[+#]/.test(b.san)) add(i, drop <= 50)
      if (id === 16 && bad) {
        add(i, g.result !== 'Derrota')
        break
      }
      if (id === (a.end ? 20 : i < 20 ? 18 : 19)) add(i, bad)
    }
  }
  const n = cases.filter((c) => c.yes).length,
    N = perGame.includes(id) ? coverage : cases.length
  const value = perGame.includes(id) ? (N ? n / N : undefined) : rate(n, N)
  const distinct = new Set(cases.map((x) => x.g.id)).size
  return {
    n,
    N,
    value,
    cases,
    coverage,
    distinct,
    interval:
      !perGame.includes(id) && N ? (distinct === N ? wilson(n, N) : groupedInterval(cases)) : undefined,
  }
}
export function wilson(x: number, n: number) {
  const p = x / n,
    z = 1.96,
    d = 1 + (z * z) / n,
    c = p + (z * z) / (2 * n),
    s = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)
  return [(100 * (c - s)) / d, (100 * (c + s)) / d]
}
export const precision = (gs: Game[]) => average(gs.map((g) => g.accuracy[g.side]))
export function periods(games: Game[], spec: string, now = Date.now()) {
  if (spec === 'all') {
    const dated = games.filter((g) => g.date > 0).sort((a, b) => b.date - a.date)
    const mid = Math.ceil(dated.length / 2)
    return {
      now: dated.slice(0, mid),
      before: dated.slice(mid),
      label:
        'Antes reúne as partidas mais antigas e Agora, as mais recentes. Divisão em duas metades por quantidade.',
    }
  }
  if (spec.startsWith('n')) {
    const n = Number(spec.slice(1))
    return {
      now: games.slice(0, n),
      before: games.slice(n, n * 2),
      label: 'Últimas ' + n + ' partidas em comparação com as ' + n + ' anteriores',
    }
  }
  const [a, b] = spec.split('_')
  const end = new Date(b ? b + 'T00:00' : now)
  end.setHours(24, 0, 0, 0)
  const start = a.includes('-') ? new Date(a + 'T00:00') : new Date(end)
  if (!a.includes('-')) start.setDate(start.getDate() - Number(a))
  const days = Math.round((+end - +start) / 86400000),
    prev = new Date(start)
  prev.setDate(start.getDate() - days)
  return {
    now: games.filter((g) => g.date >= +start && g.date < +end),
    before: games.filter((g) => g.date >= +prev && g.date < +start),
    label:
      (b ? 'Período selecionado' : 'Últimos ' + days + ' dias') +
      ' em comparação com os ' +
      days +
      ' anteriores',
  }
}
