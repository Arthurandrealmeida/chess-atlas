import type { Link, Branch } from './tree'
import { familyOf, colors } from './tree'
import { drawCurve, extend, paintLabels } from './mapGeometry'
import { continuations, locate, unique, type layout } from './graph'
import { key, average, rate, own, type Game } from '../types'
import { loss } from './stats'

type Drawing = ReturnType<typeof layout>
type Box = { left: number; right: number; top: number; bottom: number }
const curves = new WeakMap<Link, Box>()
function bounds(edge: Link) {
  let box = curves.get(edge)
  if (!box) {
    // All cubic Bézier segments lie inside the convex hull of their four control points.
    const [a, b, c, d, e, f, g, h] = edge.path.slice(1).split(/[ C]/).map(Number)
    box = {
      left: Math.min(a, c, e, g),
      right: Math.max(a, c, e, g),
      top: Math.min(b, d, f, h),
      bottom: Math.max(b, d, f, h),
    }
    curves.set(edge, box)
  }
  return box
}

export function visibleMap(drawing: Drawing, camera: number[], keep: string[]) {
  const { width, height } = drawing
  const [x, y, z] = camera
  const cx = width / 2 - x / z,
    cy = height / 2 - y / z
  const halfW = (width / 2 + 42) / z,
    halfH = (height / 2 + 42) / z
  const intersects = (b: Box) =>
    b.left <= cx + halfW && b.right >= cx - halfW && b.top <= cy + halfH && b.bottom >= cy - halfH
  const nodes = drawing.nodes.filter((n) => {
    if (keep.includes(n.key) || (Math.abs(n.x - cx) <= halfW && Math.abs(n.y - cy) <= halfH)) return true
    if (!n.label) return false
    const tx = n.x + (n.lx ?? 0),
      ty = n.y + (n.ly ?? 0),
      font = n.font ?? 16
    return Math.abs(tx - cx) < halfW + font * n.label.length * 0.5 && Math.abs(ty - cy) < halfH + font
  })
  const edges = drawing.edges.filter((e) => intersects(bounds(e)))
  return { nodes, edges }
}

// Grow from an actual visit. Never discard a path simply because the overview
// did not have space for it. A repetition can lead back to an existing vertex.
export function followPosition(
  base: Drawing,
  games: Game[],
  focus: string,
  ref: string,
  ply: number,
  root: string,
  stars: Set<string>,
  level: number,
  minimum: number,
  limit?: number,
): Drawing {
  if (!focus || !base.nodes.length) return base
  const matches = locate(games, focus)
  const current = matches.find((h) => h.g.id === ref && h.i === ply) ?? matches[0]
  if (!current) return base
  const { g, i } = current
  const start = root ? g.steps.findIndex((s) => key(s.fen) === root) : 0
  if (start < 0 || i < start) return base
  const vertices = new Map<string, Branch>()
  const all: Branch[] = base.nodes.map((n) => ({ ...n, children: [], mass: 0, size: 1, height: 0 }))
  for (const n of all) vertices.set(n.key, n)
  const links = base.edges.slice(),
    seen = new Set(links.map((e) => e.a + '|' + e.b))
  const extra: Array<{ a: Branch; b: Branch; count: number; ref: string; ply: number; san: string }> = []
  function append(from: string, game: Game, at: number, count: number) {
    const a = vertices.get(from),
      step = game.steps[at],
      to = key(step.fen)
    if (!a || (limit != null && a.depth >= limit)) return false
    let b = vertices.get(to)
    if (!b) {
      const hits = locate(games, to),
        refs = unique(hits.map((h) => h.g))
      if (refs.length < minimum) return false
      const family = familyOf(step.book, a.family)
      const chances = hits.filter((h) => h.g.analysis?.complete && h.g.steps[h.i + 1] && own(h.g, h.i))
      b = {
        key: to,
        name: step.book || '',
        family,
        san: step.san,
        depth: a.depth + 1,
        count: refs.length,
        visits: hits.length,
        x: 0,
        y: 0,
        color: colors[family] || (a.depth ? a.color : '#98AEDB'),
        label: '',
        parent: a.key,
        win: rate(refs.filter((g) => g.result === 'Vitória').length, refs.length),
        acc: average(refs.map((g) => g.accuracy[g.side])),
        error: rate(chances.filter((h) => loss(h.g, h.i) >= 200).length, chances.length),
        favorite: refs.some((g) => stars.has(g.id)),
        ref: game.id,
        ply: at,
        radius: 3,
        level,
        children: [],
        size: 1,
        mass: 0,
        height: 0,
      }
      vertices.set(to, b)
      all.push(b)
      a.children.push(b)
    }
    const id = from + '|' + to
    if (!seen.has(id)) {
      seen.add(id)
      extra.push({ a, b, count, ref: game.id, ply: at, san: step.san })
    }
    return true
  }
  // Reconnect a search result or a previously hidden line at its nearest visible ancestor.
  let anchor = i
  while (anchor > start && !vertices.has(key(g.steps[anchor].fen))) anchor--
  for (let j = anchor + 1; j <= i; j++) {
    const parent = key(g.steps[j - 1].fen)
    if (
      !append(
        parent,
        g,
        j,
        locate(games, parent).filter((h) => h.g.steps[h.i + 1]?.san === g.steps[j].san).length,
      )
    )
      break
  }
  let cursor = focus,
    visits = matches
  const traversed = new Set<string>()
  while (vertices.has(cursor) && !traversed.has(cursor)) {
    traversed.add(cursor)
    const choices = continuations(visits)
    for (const [j, c] of choices.entries()) {
      const first = c.refs.find((h) => h.g === g && h.i >= i) ?? c.refs[0]
      if (append(cursor, first.g, first.i + 1, c.refs.length) && j < 5 && !traversed.has(c.node)) {
        const b = vertices.get(c.node)!
        b.preview = c.move
        b.ref = first.g.id
        b.ply = first.i + 1
      }
    }
    if (choices.length !== 1 || choices[0].games.length < 2) break
    cursor = choices[0].node
    visits = choices[0].refs.map((h) => ({ g: h.g, i: h.i + 1 }))
  }
  if (!extra.length && !all.some((n) => n.preview)) return base
  if (all.length > base.nodes.length) extend(all, base.nodes.length, vertices, base, level, true)
  for (const { a, b, ...edge } of extra) {
    const tree = b.parent === a.key
    links.push({
      ...edge,
      a: a.key,
      b: b.key,
      tree,
      path: drawCurve(a, b, vertices, base, tree),
      weight: 1.15,
    })
  }
  for (const n of all) n.label = ''
  const previous = new Map(
    base.nodes
      .filter((n) => n.label && n.label !== n.family && n.label !== n.san)
      .map((n) => [n.key, n.label]),
  )
  const trail = new Map<string, string>()
  for (let j = Math.max(anchor + 1, i - 5); j <= i; j++) trail.set(key(g.steps[j].fen), g.steps[j].san)
  paintLabels(all, links, {
    trail,
    width: base.width,
    height: base.height,
    detail: level,
    variant: (k) => previous.get(k),
  })
  return { ...base, nodes: all, edges: links }
}
