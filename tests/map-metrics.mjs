// Medidas na tela em CSS px, depois do enquadramento. Cada par de curvas conta no máximo uma vez.
export async function measureMap() {
  const graph = document.querySelector('.map')
  await Promise.allSettled(graph.getAnimations({ subtree: true }).map((a) => a.finished))
  const box = document.querySelector('.universe').getBoundingClientRect()
  const top = document.querySelector('.universe header').getBoundingClientRect().bottom
  const circles = Array.from(graph.querySelectorAll('g g'))
    .map((g) => g.querySelector('circle:last-of-type'))
    .filter(Boolean)
  const nodes = circles.map((el) => {
    const r = el.getBoundingClientRect()
    return {
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
      r: r.width / 2,
      color: getComputedStyle(el).fill,
    }
  })
  const labels = Array.from(graph.querySelectorAll('g g text'))
    .filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).opacity !== '0')
    .map((el) => el.getBoundingClientRect())
  const lines = Array.from(graph.querySelectorAll('path'))
    .filter((el) => getComputedStyle(el).opacity !== '0')
    .map((p) => {
      const len = p.getTotalLength(),
        m = p.getScreenCTM(),
        n = Math.max(12, Math.ceil(len / 4))
      const pts = Array.from({ length: n + 1 }, (_, i) =>
        p.getPointAtLength((len * i) / n).matrixTransform(m),
      )
      return { pts, b: p.getBoundingClientRect() }
    })
  const inside = (r, p, d = 0) =>
    p.x > r.left - d && p.x < r.right + d && p.y > r.top - d && p.y < r.bottom + d
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const intersect = (a, b) =>
    a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
  function collide(a, b) {
    if (!intersect(a.b, b.b)) return false
    if ([a.pts[0], a.pts.at(-1)].some((p) => dist(p, b.pts[0]) < 0.2 || dist(p, b.pts.at(-1)) < 0.2))
      return false
    for (let i = 1; i < a.pts.length; i++)
      for (let j = 1; j < b.pts.length; j++) {
        const p = a.pts[i - 1],
          q = a.pts[i],
          u = b.pts[j - 1],
          v = b.pts[j]
        if (cross(p, q, u) * cross(p, q, v) < 0 && cross(u, v, p) * cross(u, v, q) < 0) return true
      }
    return false
  }
  const pairs = (xs, fn) => xs.reduce((s, a, i) => s + xs.slice(i + 1).filter((b) => fn(a, b)).length, 0)
  const span = (k) => Math.max(...nodes.map((p) => p[k])) - Math.min(...nodes.map((p) => p[k]))
  const density = [0, 0, 0, 0]
  for (const p of nodes)
    density[+(p.x > box.left + box.width / 2) + 2 * +(p.y > top + (box.bottom - top) / 2)]++
  const width = span('x') / box.width,
    height = span('y') / (box.bottom - top)
  const pct = (n) => +(100 * n).toFixed(1)
  return {
    nodes: nodes.length,
    links: lines.length,
    crossings: pairs(lines, collide),
    overlap: pairs(nodes, (a, b) => dist(a, b) < a.r + b.r),
    labels: labels.length,
    labelOverlap: pairs(labels, intersect),
    labelNodes: labels.filter((l) => nodes.some((n) => inside(l, n, n.r))).length,
    labelLines: labels.filter((l) => lines.some((p) => p.pts.some((n) => inside(l, n)))).length,
    lineNodes: lines.reduce(
      (s, p) =>
        s +
        nodes.filter(
          (n) =>
            dist(p.pts[0], n) > 0.1 &&
            dist(p.pts.at(-1), n) > 0.1 &&
            p.pts.some((a) => dist(a, n) < n.r),
        ).length,
      0,
    ),
    uncolored: pct(
      nodes.filter((n) => ['rgb(255, 241, 210)', 'rgb(255, 242, 213)'].includes(n.color)).length > 0
        ? (nodes.filter((n) => n.color === nodes[0].color).length - 1) / Math.max(1, nodes.length - 1)
        : 0,
    ),
    colors: new Set(nodes.map((p) => p.color)).size,
    quadrants: density,
    width: pct(width),
    height: pct(height),
    area: pct(width * height),
    nearest:
      nodes.length < 2
        ? null
        : +(
            nodes.reduce(
              (s, n) => s + Math.min(...nodes.filter((o) => o !== n).map((o) => dist(o, n))),
              0,
            ) / nodes.length
          ).toFixed(1),
  }
}
