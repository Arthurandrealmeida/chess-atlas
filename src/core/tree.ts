import type { GraphGame } from './graph'
import { average, rate } from '../types'
import { arrange, paintLabels, drawCurve, extend, hash, type Viewport } from './mapGeometry'

export const colors: Record<string, string> = {
  Siciliana: '#79E3BA',
  Italiana: '#98ADFA',
  Francesa: '#75CDF4',
  'Gambito do Rei': '#F39AB5',
  'Gambito da Dama': '#F5B77B',
  Inglesa: '#A6DB9A',
  'Sistema Londres': '#C7A3EA',
  Espanhola: '#8399ED',
  'Caro-Kann': '#62C5B8',
  Pirc: '#DB9CDB',
  Escandinava: '#74CCD6',
  'Peão do Rei': '#98AEDB',
  'Peão da Dama': '#B69BDD',
  'Cavalo do Rei': '#98ADFA',
  Índia: '#D19ED2',
  Zukertort: '#B8A2E4',
  Alekhine: '#E4AFC9',
  Nimzowitsch: '#AECBD4',
  Petrov: '#CBB0FE',
  'Abertura do Bispo': '#87C1EF',
}
const auxiliary = [
  '#B4ABF1',
  '#97C8F2',
  '#E5ABBF',
  '#C1DB98',
  '#EDA87F',
  '#A7B7E6',
  '#86D9C6',
  '#DB9CDB',
]
export function familyOf(name = '', previous = '') {
  if (!name) return previous
  if (name === 'Center') return 'Jogo do Centro'
  if (name === 'Englund Gambit') return 'Gambito Englund'
  if (/^King's Gambit/.test(name)) return 'Gambito do Rei'
  if (/^Queen's Gambit/.test(name)) return 'Gambito da Dama'
  if (/^Petrov/.test(name)) return 'Petrov'
  if (/London System/.test(name)) return 'Sistema Londres'
  if (/Sicilian/.test(name)) return 'Siciliana'
  if (/Italian Game/.test(name)) return 'Italiana'
  if (/Caro-Kann/.test(name)) return 'Caro-Kann'
  if (/French Defense/.test(name)) return 'Francesa'
  if (colors[name] && !generic.has(name)) return name
  if (previous && colors[previous] && !generic.has(previous)) return previous
  return name
}
const generic = new Set(['Peão do Rei', 'Peão da Dama', 'Cavalo do Rei', 'Índia', 'Zukertort'])
export type Vertex = {
  key: string
  name: string
  family: string
  san: string
  depth: number
  count: number
  visits: number
  x: number
  y: number
  color: string
  label: string
  lx?: number
  ly?: number
  font?: number
  parent?: string
  win?: number
  acc?: number
  error?: number
  favorite: boolean
  ref: string
  ply: number
  radius: number
  level: number
  preview?: string
}
export type Branch = Vertex & { children: Branch[]; size: number; height: number; mass: number }
type Arrival = { a: string; b: string; count: number; ref: string; ply: number; san: string }
type Raw = Branch & {
  ids: Set<string>
  votes: Map<string, number>
  incoming: Arrival[]
  wins: number
  accs: number[]
  bad: number
  opps: number
}
export type Link = Arrival & { tree: boolean; path: string; weight: number }
function collect(games: GraphGame[], report?: (done: number) => void) {
  let done = 0
  const positions = new Map<string, Raw>(),
    edges = new Map<string, Arrival>()
  for (const game of games) {
    let family = ''
    for (const name of game.prior ?? []) family = familyOf(name, family)
    for (let i = 0; i < game.path.length; i++) {
      const key = game.path[i],
        san = game.moves?.[i] || '',
        ply = i + (game.offset ?? 0),
        name = game.names[i] || ''
      family = familyOf(name, family)
      let p = positions.get(key)
      if (!p) {
        p = {
          key,
          san,
          name,
          ref: game.id,
          ply,
          depth: i,
          count: 0,
          visits: 0,
          x: 0,
          y: 0,
          label: '',
          family: '',
          color: '',
          radius: 0,
          level: -1,
          favorite: false,
          ids: new Set(),
          votes: new Map(),
          incoming: [],
          wins: 0,
          accs: [],
          bad: 0,
          opps: 0,
          children: [],
          size: 1,
          height: 0,
          mass: 0,
        }
        positions.set(key, p)
      }
      if (i < p.depth) {
        p.depth = i
        p.ply = ply
        p.ref = game.id
        p.san = san
      }
      p.visits++
      if (family) p.votes.set(family, (p.votes.get(family) ?? 0) + 1)
      if (!p.ids.has(game.id)) {
        p.ids.add(game.id)
        p.count++
        p.wins += Number(game.win)
        p.favorite ||= game.favorite
        if (game.acc != null) p.accs.push(game.acc)
      }
      const err = game.errors[i]
      if (game.analyzed && i + 1 < game.path.length && err != null) {
        p.opps++
        p.bad += Number(err >= 200)
      }
      if (!i) continue
      const a = game.path[i - 1],
        id = a + '|' + key
      let edge = edges.get(id)
      if (!edge) {
        edge = { a, b: key, count: 0, ref: game.id, ply, san }
        edges.set(id, edge)
        p.incoming.push(edge)
      }
      edge.count++
    }
    if (report && ++done % 250 === 0) report(done)
  }
  return { positions, edges }
}
const branchLimit = (n: Branch) =>
  !n.depth ? 5 : n.depth === 1 && n.count > 100 ? 7 : n.depth < 3 ? 4 : 3
const order = (a: Branch, b: Branch) => b.count - a.count || b.size - a.size || hash(a.key) - hash(b.key)
// Only the drawing uses one arrival. The original graph keeps repeats and all incoming edges.
export function layout(
  gs: GraphGame[],
  minimum = 1,
  cap = 450,
  options: Viewport = { width: 1300, height: 800 },
) {
  return prepareTree(gs, minimum)(cap, options)
}
export function prepareTree(gs: GraphGame[], minimum = 1, report?: (done: number) => void) {
  const { positions, edges } = collect(gs, report)
  const ranked = [...positions.values()]
    .filter((p) => p.count >= minimum)
    .sort((a, b) => a.depth - b.depth || order(a, b))
  const roots: Raw[] = [],
    available = new Set<string>()
  for (const p of ranked) {
    if (!p.depth) roots.push(p)
    else {
      const e = p.incoming
        .filter((e) => available.has(e.a) && positions.get(e.a)!.depth < p.depth)
        .sort((a, b) => b.count - a.count || hash(a.a) - hash(b.a))[0]
      if (!e) continue
      p.parent = e.a
      p.ref = e.ref
      p.ply = e.ply
      p.san = e.san
      positions.get(e.a)!.children.push(p)
    }
    available.add(p.key)
    p.family =
      [...p.votes].sort((a, b) => b[1] - a[1] || hash(a[0]) - hash(b[0]))[0]?.[0] ||
      positions.get(p.parent || '')?.family ||
      ''
    const ancestor = positions.get(p.parent || '')
    p.color = !p.depth
      ? '#FFF2D5'
      : !p.family && ancestor?.depth
        ? ancestor.color
        : colors[p.family] || auxiliary[hash(p.family || p.san) % auxiliary.length]
    p.win = rate(p.wins, p.count)
    p.acc = average(p.accs)
    p.error = rate(p.bad, p.opps)
  }
  // The cached tree needs totals and real edges, not per-game aggregation buffers.
  const total = positions.size
  for (const p of ranked) {
    p.ids.clear()
    p.votes.clear()
    p.incoming.length = 0
    p.accs.length = 0
  }
  // Prioritize the first real fork after an uninterrupted run of shared moves.
  // A line is scheduled as one unit, including both replies, rather than ending mid-run.
  const families = new Map<string, number>()
  for (const n of ranked)
    if (n.family && !generic.has(n.family))
      families.set(n.family, Math.max(n.count, families.get(n.family) ?? 0))
  const forks = ranked
    .flatMap((n) => {
      if (n.count < 2 || n.children.length < 2 || !available.has(n.key)) return []
      let head = n
      while (head.parent) {
        const parent = positions.get(head.parent)!
        if (parent.children.length !== 1 || parent.count !== n.count) break
        head = parent
      }
      const shared = n.depth - head.depth
      if (shared < 2) return []
      const path: Branch[] = []
      for (
        let cur: Branch | undefined = n;
        cur;
        cur = cur.parent ? positions.get(cur.parent) : undefined
      )
        path.push(cur)
      const weight =
        Math.sqrt(families.get(n.family) ?? n.count) * Math.log2(shared + 1) * Math.log2(2 + n.count)
      return [{ path: [...path.reverse(), ...n.children.slice(0, branchLimit(n))], weight }]
    })
    .sort((a, b) => b.weight - a.weight)
  positions.clear()
  for (let i = ranked.length - 1; i >= 0; i--) {
    const n = ranked[i]
    n.children.sort(order)
    n.size += n.children.reduce((s, c) => s + c.size, 0)
  }
  return function render(cap: number, options: Viewport) {
    for (const n of ranked) {
      n.level = -1
      n.mass = 0
      n.label = ''
      delete n.lx
      delete n.ly
      delete n.font
    }
    const shown = new Map<string, Branch>(),
      cursor = new Map<Branch, number>()
    function add(p: Branch, level: number) {
      if (shown.has(p.key)) return
      p.level = level
      shown.set(p.key, p)
      if (p.children.length) cursor.set(p, 0)
    }
    for (const root of roots.slice(0, cap)) add(root, 0)
    function grow(limit: number, level: number) {
      while (cursor.size && shown.size < limit) {
        let choice: Branch | undefined,
          best = -1
        for (const [p, j] of cursor) {
          const n = p.children[j]
          if (!level && j >= branchLimit(p)) continue
          // Keep a mix of strong continuations and less frequent families.
          const score =
            ((1 + Math.log2(n.count)) * (1 + 0.21 * Math.log2(n.size))) / (1 + 0.22 * j ** 1.4)
          if (score > best) {
            best = score
            choice = p
          }
        }
        if (!choice) break
        const j = cursor.get(choice)!
        add(choice.children[j], level)
        if (j + 1 === choice.children.length) cursor.delete(choice)
        else cursor.set(choice, j + 1)
      }
    }
    function allocate(n: Branch, budget: number) {
      if (budget <= 1 || !n.children.length) return
      const limit = branchLimit(n)
      const k = Math.min(n.children.length, limit, Math.max(1, Math.floor((budget + 1) / 3)))
      const selected = n.children.slice(0, k),
        quota = selected.map(() => 1)
      const weights = selected.map(
        (c) => Math.pow(c.size, n.depth === 0 ? 0.56 : 0.67) * (1 + 0.085 * Math.log2(c.count)),
      )
      for (let remaining = budget - 1 - k; remaining > 0; remaining--) {
        let top = -1,
          index = -1
        for (let j = 0; j < k; j++) {
          const v = weights[j] / (quota[j] + 1)
          if (quota[j] < selected[j].size && v > top) {
            top = v
            index = j
          }
        }
        if (index === -1) break
        quota[index]++
      }
      selected.forEach((c) => add(c, 0))
      if (n.children.length > k) cursor.set(n, k)
      else cursor.delete(n)
      selected.forEach((c, i) => allocate(c, quota[i]))
    }
    const reserve = forks.length ? Math.floor(cap * (cap < 80 ? 0.31 : 0.18)) : 0
    for (const root of roots.slice(0, cap)) allocate(root, Math.floor((cap - reserve) / roots.length))
    let room = reserve
    for (const fork of forks) {
      if (room < 2) break
      const missing = fork.path.filter((p) => !shown.has(p.key))
      if (missing.length > room || missing.length + shown.size > cap) continue
      for (const node of missing) add(node, 0)
      room -= missing.length
    }
    grow(cap, 0)
    const overview = [...shown.values()]
    const kept = new Map(overview.map((n) => [n, n.children]))
    for (const n of overview) n.children = n.children.filter((c) => c.level === 0)
    arrange(
      roots.filter((r) => r.level === 0),
      overview,
      options,
    )
    for (const n of overview) n.children = kept.get(n)!
    const maxLevel = options.detail ?? 0
    for (let level = 1; level <= maxLevel; level++) {
      const start = shown.size
      grow(Math.round(cap * [1, 2.1, 3.75, 6][level]), level)
      extend([...shown.values()], start, shown, options, level)
    }
    const list = [...shown.values()]
    const links: Link[] = []
    for (const e of edges.values()) {
      const a = shown.get(e.a),
        b = shown.get(e.b)
      if (!a || !b) continue
      const tree = b.parent === a.key
      links.push({
        ...e,
        tree,
        path: drawCurve(a, b, shown, options, tree),
        weight: !tree
          ? 0.75
          : Math.min(2.25, 0.79 + 0.13 * Math.log2(e.count + 1) + (b.depth < 3 ? 0.52 : 0)),
      })
    }
    paintLabels(list, links, options)
    const nodes: Vertex[] = list.map((item) => {
      const {
        ids: _i,
        votes: _v,
        incoming: _e,
        children: _c,
        accs: _a,
        wins: _w,
        bad: _b,
        opps: _o,
        mass: _m,
        size: _s,
        height: _h,
        ...n
      } = item as Raw
      return n
    })
    return { nodes, edges: links, total, width: options.width, height: options.height }
  }
}
