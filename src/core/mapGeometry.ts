import type { Branch, Link, Vertex } from './tree'
export type Viewport = {
  width: number
  height: number
  detail?: number
  anchors?: Map<string, { x: number; y: number }>
  variant?: (key: string) => string | undefined
  trail?: Map<string, string>
}
type Point = { x: number; y: number }
const turn = 2 * Math.PI
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b))
export function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
const jitter = (p: Vertex) => hash(p.key) / 4294967296 - 0.5
const sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y })
const unit = (p: Point) => {
  const l = Math.hypot(p.x, p.y) || 1
  return { x: p.x / l, y: p.y / l }
}
function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
const radial = (p: Point, s: Viewport) => unit({ x: p.x - s.width / 2, y: p.y - s.height / 2 })
const step = (a: Point, p: Point, k: number) => ({ x: a.x + k * p.x, y: a.y + k * p.y })
const mix = (a: Point, b: Point, t: number) => ({
  x: a.x * (1 - t) + b.x * t,
  y: a.y * (1 - t) + b.y * t,
})
function order(n: Branch, parent?: Branch) {
  const preferred: Record<string, number> = !parent
    ? { e4: 1, d4: 2, Nf3: 3, c4: 4 }
    : parent.san === 'e4'
      ? { d5: 1, e6: 2, e5: 3, Nc6: 4, Nf6: 5, c6: 6, c5: 7, d6: 8 }
      : parent.san === 'e5'
        ? { Bc4: 2, Nf3: 3, f4: 4, d4: 5 }
        : parent.san === 'd4'
          ? { d5: 1, Nf6: 3 }
          : {}
  return preferred[n.san] ?? 9 + (hash(n.san) % 1000) / 1000
}
function prepare(n: Branch) {
  n.children.forEach(prepare)
  n.height = n.children.reduce((m, c) => Math.max(m, c.height + 1), 0)
  n.mass = n.children.reduce((s, c) => s + c.mass, 0) + 1
  const r = Math.log2(n.count + 1)
  n.radius = !n.depth
    ? 10.6
    : !n.children.length
      ? clamp(2.42 + 0.28 * r, 2.65, 3.6)
      : n.mass >= 8 || n.depth === 1
        ? clamp(5 + 0.5 * r + 0.35 * Math.log2(n.mass), 6.5, 9.4)
        : clamp(3.32 + 0.36 * r + 0.35 * Math.log2(n.mass), 3.2, 6)
}
function parts(children: Branch[], root: boolean) {
  const weights = children.map(
    (c) => Math.pow(c.mass, root ? 0.72 : 0.77) * (1 + 0.065 * Math.log2(c.count + 1)),
  )
  const total = weights.reduce((a, b) => a + b, 0)
  const min = Math.min(0.21 / children.length, 0.035)
  const spans = weights.map((x) => min + ((1 - min * children.length) * x) / total)
  if (root && children.length > 1) {
    const big = spans.findIndex((x) => x > 0.61)
    if (big >= 0) {
      const rest = 1 - spans[big]
      for (let i = 0; i < spans.length; i++) spans[i] = i === big ? 0.61 : (spans[i] * 0.39) / rest
    }
  }
  return spans
}
export function arrange(roots: Branch[], nodes: Branch[], s: Viewport) {
  const { width: w, height: h } = s,
    cx = w / 2,
    cy = h / 2
  const narrow = w < 530
  function place(n: Branch, start: number, span: number, progress: number) {
    if (!n.children.length) return
    n.children.sort((a, b) => order(a, n.depth ? n : undefined) - order(b, n.depth ? n : undefined))
    const weights = parts(n.children, !n.depth)
    if (!n.depth) {
      const principal =
        n.children.find((c) => c.san === 'e4') || n.children.reduce((a, b) => (a.mass > b.mass ? a : b))
      const j = n.children.indexOf(principal)
      const heading = principal.san === 'd4' ? 0.32 : principal.san === 'c4' ? 2.56 : -2.02
      start = heading - span * (weights.slice(0, j).reduce((a, b) => a + b, 0) + weights[j] / 2)
    }
    for (const [j, c] of n.children.entries()) {
      const arc = weights[j] * span
      const theta = start + arc / 2 + jitter(c) * Math.min(0.13, arc * 0.18)
      const cost = c.height + 1
      const share = clamp((1.7 + jitter(c) * 0.48) / (cost + 0.62), 0.135, 0.68)
      const f = n.children.length === 1 ? 0 : j / (n.children.length - 1) - 0.5
      const r =
        progress +
        (1 - progress) *
          (c.height ? share : clamp(0.74 - 0.072 * (n.height - 1) + 0.42 * jitter(c), 0.22, 0.97))
      const u = Math.cos(theta),
        v = Math.sin(theta),
        edge = Math.pow(u ** 4 + v ** 4, -0.25)
      const aim = {
        x: cx + u * edge * r * (cx - (narrow ? 13 : 35)),
        y: cy + v * edge * r * (cy - (narrow ? 19 : 27)),
      }
      const vector = sub(aim, n),
        heading = unit(vector)
      const l = distance(aim, n)
      const away = n.depth ? radial(n, s) : heading
      const reach =
        (1 - 0.17 * Math.min(1, Math.abs(f) * 1.3)) * (c.height ? 1 : 0.88 + jitter(c) * 0.32)
      const axis = unit(mix(heading, away, n.depth ? 0.1 : 0))
      const bend = Math.min(23.1, l * 0.28) * jitter(c) + Math.min(l, 48) * f * 0.266
      c.x = n.x + axis.x * l * reach - axis.y * bend
      c.y = n.y + axis.y * l * reach + axis.x * bend
      const childSpan =
        span === turn && n.children.length === 1
          ? turn
          : Math.min(arc * (n.children.length > 1 ? 0.93 : 1), turn * (n.depth === 0 ? 0.81 : 0.5))
      place(c, theta - childSpan / 2, childSpan, r)
      start += arc
    }
  }
  for (const [j, root] of roots.entries()) {
    root.x = cx
    root.y = cy
    if (roots.length > 1) {
      root.x += Math.cos((j * turn) / roots.length) * w * 0.12
      root.y += Math.sin((j * turn) / roots.length) * h * 0.12
    }
    prepare(root)
    place(root, 0, turn, 0)
  }
  // Fit each axis in the layout itself. SVG uses the same scale on both axes.
  if (nodes.length >= 12) {
    const maxX = Math.max(...nodes.map((n) => Math.abs(n.x - cx))) || 1
    const maxY = Math.max(...nodes.map((n) => Math.abs(n.y - cy))) || 1
    const sx = Math.min(1.35, (cx - (narrow ? 15 : 42)) / maxX),
      sy = Math.min(1.35, (cy - 24) / maxY)
    for (const p of nodes) {
      p.x = cx + (p.x - cx) * sx
      p.y = cy + (p.y - cy) * sy
      const old = s.anchors?.get(p.key)
      if (old && distance(p, old) < Math.min(w, h) * 0.065) Object.assign(p, mix(p, old, 0.65))
    }
  }
  if (!narrow) for (const p of nodes) if (p.y > h * 0.65) p.x = Math.min(w - 78, p.x)
  const home = nodes.map((p) => ({ x: p.x, y: p.y }))
  const cell = narrow ? 18 : 31
  for (let pass = 0; pass < 16; pass++) {
    const grid = new Map<number, Branch[]>()
    for (let i = 0; i < nodes.length; i++) {
      const p = nodes[i],
        x = Math.floor(p.x / cell),
        y = Math.floor(p.y / cell)
      for (let a = x - 1; a <= x + 1; a++)
        for (let b = y - 1; b <= y + 1; b++)
          for (const q of grid.get(a + b * 65536) ?? []) {
            const delta = distance(p, q),
              min = p.radius + q.radius + (narrow ? 6 : 15)
            if (delta >= min) continue
            const dir = delta ? unit(sub(p, q)) : { x: 1, y: 0 }
            const amount = (min - delta) * 0.54
            if (p.depth) Object.assign(p, step(p, dir, amount))
            if (q.depth) Object.assign(q, step(q, dir, -amount))
          }
      const k = x + y * 65536
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k)!.push(p)
      if (!p.depth) continue
      const anchor = home[i],
        reach = narrow ? 13 : 22
      p.x = clamp(p.x, Math.max(10, anchor.x - reach), Math.min(w - 10, anchor.x + reach))
      p.y = clamp(p.y, Math.max(10, anchor.y - reach), Math.min(h - 10, anchor.y + reach))
    }
  }
  separateEdges(nodes, s)
}
// Move an obstructing point and its incident branches apart within a bounded neighbourhood.
function separateEdges(nodes: Branch[], s: Viewport) {
  const byKey = new Map(nodes.map((n) => [n.key, n]))
  const origin = nodes.map((p) => ({ x: p.x, y: p.y }))
  const lines = nodes.filter((n) => n.parent).map((n) => ({ a: byKey.get(n.parent!)!, b: n }))
  const margin = s.width < 530 ? 3 : 7
  for (let pass = 0; pass < 12; pass++) {
    let changed = false
    for (const { a, b } of lines) {
      const path = drawCurve(a, b, byKey, s, true)
      const pts = samples(path)
      const loX = Math.min(a.x, b.x) - 50,
        hiX = Math.max(a.x, b.x) + 50,
        loY = Math.min(a.y, b.y) - 50,
        hiY = Math.max(a.y, b.y) + 50
      for (const p of nodes) {
        if (p === a || p === b || p.x < loX || p.x > hiX || p.y < loY || p.y > hiY) continue
        let d = p.radius + margin,
          nearest = -1
        for (let j = 0; j < pts.length; j++) {
          const sq = (pts[j].x - p.x) ** 2 + (pts[j].y - p.y) ** 2
          if (sq < d * d) {
            d = Math.sqrt(sq)
            nearest = j
          }
        }
        if (nearest < 0) continue
        const dir = unit(sub(p, pts[nearest]))
        const push = (p.radius + margin - d) * 0.6
        const t = nearest / (pts.length - 1)
        if (p.depth) Object.assign(p, step(p, dir, push))
        if (a.depth) Object.assign(a, step(a, dir, -(1 - t) * push))
        Object.assign(b, step(b, dir, -t * push))
        changed = true
      }
    }
    if (!changed) break
    for (const [i, p] of nodes.entries()) {
      if (!p.depth) continue
      const lim = s.width < 530 ? 11 : 32
      p.x = clamp(p.x, Math.max(11, origin[i].x - lim), Math.min(s.width - 11, origin[i].x + lim))
      p.y = clamp(p.y, Math.max(11, origin[i].y - lim), Math.min(s.height - 11, origin[i].y + lim))
    }
  }
}
// The visible core never moves on zoom. Fill free space close to the real parent.
export function extend(
  all: Branch[],
  start: number,
  byKey: Map<string, Branch>,
  s: Viewport,
  level: number,
  following = false,
) {
  const extent = [1, 1.65, 2.8, 4.6][level]
  const grid = new Map<number, Branch[]>(),
    cell = 30
  const traces = new Map<number, Point[]>(),
    binSize = 10
  function trace(p: Branch) {
    if (!p.parent) return
    const path = drawCurve(byKey.get(p.parent)!, p, byKey, s, true)
    for (const pt of samples(path)) {
      const k = Math.floor(pt.x / binSize) + 65536 * Math.floor(pt.y / binSize)
      if (!traces.has(k)) traces.set(k, [])
      traces.get(k)!.push(pt)
    }
  }
  function clear(pt: Point) {
    const bin = Math.floor(pt.x / binSize) + 65536 * Math.floor(pt.y / binSize)
    let d = binSize * binSize
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const around = traces.get(bin + dx + 65536 * dy)
        if (around) for (const v of around) d = Math.min(d, (v.x - pt.x) ** 2 + (v.y - pt.y) ** 2)
      }
    return Math.sqrt(d)
  }
  const cellId = (x: number, y: number) => Math.floor(x / cell) + 65536 * Math.floor(y / cell)
  function insert(p: Branch) {
    const key = cellId(p.x, p.y)
    if (!grid.has(key)) grid.set(key, [])
    grid.get(key)!.push(p)
    trace(p)
  }
  for (let i = 0; i < start; i++) insert(all[i])
  for (let i = start; i < all.length; i++) {
    const p = all[i],
      a = byKey.get(p.parent!)!
    const out = radial(a, s),
      base = Math.atan2(out.y, out.x) + jitter(p) * 0.58
    const seed = hash(p.key)
    let best = -Infinity
    for (let k = 0; k < 27; k++) {
      // Near a border, the outward arc may have no legal candidate.
      if (k === 19 && best > -Infinity) break
      const angle = k >= 19 ? (k * Math.PI) / 4 : base + Math.sin(k * 2.4) * (a.depth ? 1.44 : Math.PI)
      const len = following
        ? (43 + ((k * 13 + seed) % 15)) / extent
        : (24 + ((k * 13 + seed) % 43)) / extent
      const pt = { x: a.x + len * Math.cos(angle), y: a.y + len * Math.sin(angle) }
      // The overview fits the viewport. A selected line can keep growing as the camera pans.
      if (following) {
        if (a.depth && Math.cos(angle) * out.x + Math.sin(angle) * out.y < 0.32) continue
      } else if (pt.x < 5 || pt.x > s.width - 5 || pt.y < 5 || pt.y > s.height - 5) continue
      let nearest = following
        ? 30 / extent
        : Math.min(25 / extent, pt.x, pt.y, s.width - pt.x, s.height - pt.y)
      const bin = cellId(pt.x, pt.y)
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const near = grid.get(bin + dx + 65536 * dy)
          if (near) for (const n of near) nearest = Math.min(nearest, distance(pt, n) - n.radius)
        }
      const score =
        nearest +
        Math.min(10 / Math.sqrt(extent), clear(pt)) +
        0.7 * clear(mix(a, pt, 0.55)) -
        (Math.abs(angle - base) * 2) / extent
      if (score > best) {
        best = score
        p.x = pt.x
        p.y = pt.y
      }
    }
    if (best === -Infinity) {
      p.x = s.width / 2
      p.y = s.height / 2
    }
    p.radius = (p.children.length ? 3.6 : 2.2) / Math.sqrt(extent)
    insert(p)
  }
}
export function drawCurve(a: Branch, b: Branch, map: Map<string, Branch>, s: Viewport, tree: boolean) {
  const length = distance(a, b),
    t = unit(sub(b, a))
  const prev = a.parent ? map.get(a.parent) : undefined
  const incoming = prev ? unit(sub(a, prev)) : unit({ x: t.x - t.y * 0.68, y: t.y + t.x * 0.68 })
  const from = unit(mix(t, incoming, tree ? 0.53 : 0.24))
  const dir = unit(mix(t, radial(b, s), tree ? 0.46 : 0.22))
  const curl = 1.2 * jitter(b)
  const to = unit({ x: dir.x - dir.y * curl, y: dir.y + dir.x * curl })
  const u = step(a, from, length * 0.38),
    v = step(b, to, -length * 0.37)
  return 'M' + a.x + ' ' + a.y + 'C' + u.x + ' ' + u.y + ' ' + v.x + ' ' + v.y + ' ' + b.x + ' ' + b.y
}
type Rect = { x: number; y: number; w: number; h: number }
function pointIn(p: Point, r: Rect, pad: number) {
  return Math.abs(p.x - r.x) < r.w / 2 + pad && Math.abs(p.y - r.y) < r.h / 2 + pad
}
function samples(path: string) {
  const [x, y, u, v, r, t, b, c] = path.slice(1).split(/[ C]/).map(Number)
  const num = Math.ceil(Math.hypot(b - x, c - y) / 4)
  return Array.from({ length: num + 1 }, (_, i) => {
    const k = i / Math.max(1, num),
      a = 1 - k
    return {
      x: a ** 3 * x + 3 * a * a * k * u + 3 * a * k * k * r + k ** 3 * b,
      y: a ** 3 * y + 3 * a * a * k * v + 3 * a * k * k * t + k ** 3 * c,
    }
  })
}
export function paintLabels(nodes: Branch[], edges: Link[], s: Viewport) {
  const level = s.detail || 0,
    z = [1, 1.65, 2.8, 4.6][level]
  const font = (s.width < 530 ? 13 : s.width > 1250 ? 16 : 15) / z
  const cap = (s.width < 530 ? 4 : 8) * [1, 3, 12, 29][level]
  const grid = edges.filter((e) => e.tree).flatMap((e) => samples(e.path))
  const names = new Set<string>(),
    boxes: Rect[] = []
  const priority = (n: Branch) =>
    (s.trail?.has(n.key) ? 100 + n.depth : 0) +
    Math.log2(n.count + 1) +
    Math.log2(n.mass + 1) * 0.55 +
    (level > 1 && n.depth < 3 ? 4 : 0) +
    ([
      'Italiana',
      'Francesa',
      'Siciliana',
      'Espanhola',
      'Gambito da Dama',
      'Gambito do Rei',
      'Inglesa',
      'Sistema Londres',
    ].includes(n.family)
      ? 3
      : 0)
  const sorted = nodes
    .filter(
      (n) =>
        n.depth &&
        (n.preview ||
          s.trail?.has(n.key) ||
          level > 1 ||
          (n.family && !['Peão do Rei', 'Peão da Dama', 'Cavalo do Rei'].includes(n.family))),
    )
    .sort((a, b) => Number(!!b.preview) - Number(!!a.preview) || priority(b) - priority(a))
  for (const n of sorted) {
    const variant = level ? s.variant?.(n.key) : undefined
    const move =
      level > 1 &&
      (!n.family ||
        ['Peão do Rei', 'Peão da Dama', 'Cavalo do Rei'].includes(n.family) ||
        (names.has(n.family) && !variant))
    const san = n.preview || s.trail?.get(n.key)
    const label = san || (move ? n.san : level && names.has(n.family) ? variant || n.family : n.family)
    const tag = move || san ? n.key : label
    if (names.size >= cap) break
    if (!label || names.has(tag) || (!san && !level && n.count < 2 && nodes.length > 35)) continue
    const w = font * (0.59 * label.length + 0.7),
      h = font * 1.36
    const side = n.x > s.width / 2 ? 1 : -1
    search: for (const dy of [0, -1, 1, -2, 2, -3, 3]) {
      for (const dir of [side, -side]) {
        const x = n.x + dir * (w / 2 + n.radius + font * 0.43) * (Math.abs(dy) >= 2 ? 0.48 : 1),
          y = n.y + dy * font * 0.94
        if (
          !san &&
          (x - w / 2 < 6 || x + w / 2 > s.width - 6 || y - h / 2 < 2 || y + h / 2 > s.height - 2)
        )
          continue
        const rect = { x, y, w, h }
        if (
          boxes.some(
            (b) => Math.abs(b.x - x) < (w + b.w) / 2 + 5 && Math.abs(b.y - y) < (h + b.h) / 2 + 4,
          )
        )
          continue
        if (nodes.some((p) => pointIn(p, rect, p.radius + 2)) || grid.some((p) => pointIn(p, rect, 1)))
          continue
        names.add(tag)
        boxes.push(rect)
        n.label = label
        n.lx = x - n.x
        n.ly = y - n.y
        n.font = font
        break search
      }
    }
  }
}
