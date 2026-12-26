import { demo } from '../src/core/demo'
import { parseEntry } from '../src/core/import'
import { graphGame, layout } from '../src/core/graph'
import { writeFileSync } from 'node:fs'
const games = demo(150)
  .map((e) => parseEntry(e, 'demo', 'Atlas'))
  .filter((g) => g.steps[0].fen.startsWith('rnbqkbnr'))
const map = layout(
  games.map((g) => graphGame(g, new Set(), 11)),
  1,
  230,
)
const nodes = new Map(map.nodes.map((n) => [n.key, n]))
const lines = map.edges.map((e) => {
  const a = nodes.get(e.a)!,
    b = nodes.get(e.b)!
  const x = (a.x + b.x) / 2,
    y = (a.y + b.y) / 2
  return (
    '<path stroke="' +
    b.color +
    '" opacity=".68" stroke-width="' +
    (1.5 + Math.log(e.count) * 0.44).toFixed(2) +
    '" d="M' +
    [a.x, a.y].map(Math.round).join(' ') +
    ' Q' +
    [x + (a.y - b.y) * 0.19, y + (b.x - a.x) * 0.19, b.x, b.y].map(Math.round).join(' ') +
    '"/>'
  )
})
const pts = map.nodes.map(
  (n) =>
    '<circle fill="' +
    n.color +
    '" cx="' +
    Math.round(n.x) +
    '" cy="' +
    Math.round(n.y) +
    '" r="' +
    Math.round(5 + Math.log(n.count) * 2) +
    '"/>',
)
writeFileSync(
  'public/linhas.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1300 800" fill="none">' +
    lines.join('') +
    pts.join('') +
    '</svg>',
)
