import { it, expect } from 'vitest'
import { layout, type GraphGame } from '../src/core/graph'
import { prepareTree, colors } from '../src/core/tree'
import { demo } from '../src/core/demo'
import { graphGame } from '../src/core/graph'
import { parseEntry } from '../src/core/import'

const game = (id: string, path: string[], names: (string | undefined)[] = []): GraphGame => ({
  id,
  path,
  names,
  win: true,
  favorite: false,
  errors: [],
  analyzed: false,
})
const size = { width: 1250, height: 650 }

it('mantém chegadas alternativas e retornos, sem repetir partidas nem formar ciclos na árvore', () => {
  const gs = [
    game('1', ['r', 'a', 'c', 'r'], ['', 'Francesa']),
    game('2', ['r', 'b', 'c'], ['', 'Italiana']),
    game('3', ['r', 'b', 'c'], ['', 'Italiana']),
  ]
  const { nodes, edges } = layout(gs)
  const c = nodes.find((n) => n.key === 'c')!
  expect(c).toMatchObject({
    count: 3,
    visits: 3,
    parent: 'b',
    family: 'Italiana',
    color: colors.Italiana,
  })
  expect(nodes[0]).toMatchObject({ count: 3, visits: 4, color: '#FFF2D5', depth: 0 })
  expect(nodes.filter((n) => n.color === '#FFF2D5')).toHaveLength(1)
  expect(edges.filter((e) => !e.tree).map((e) => [e.a, e.b])).toEqual([
    ['a', 'c'],
    ['c', 'r'],
  ])
  expect(edges.filter((e) => e.tree)).toHaveLength(3)
})
it('herda a cor até fora do livro e ao aprofundar uma posição', () => {
  const gs = [
    { ...game('1', ['r', 'a', 'b'], ['', '', 'Sicilian Defense']), prior: ['Peão do Rei', 'Siciliana'] },
  ]
  const { nodes } = layout(gs)
  expect(nodes.slice(1).map((n) => n.color)).toEqual(['#79E3BA', '#79E3BA'])
  const unknown = layout([game('2', ['r', 'a', 'b'])])
  expect(unknown.nodes[2].color).toBe(unknown.nodes[1].color)
  expect(unknown.nodes[1].color).not.toBe(unknown.nodes[0].color)
})
it('mantém posições ao aproximar, voltar e recalcular o mesmo repertório', () => {
  const gs = demo(120).map((e) => graphGame(parseEntry(e, 'demo', 'Atlas'), new Set(), 12))
  const render = prepareTree(gs)
  const base = render(65, size)
  const zoom = render(65, { ...size, detail: 2 })
  const points = (xs: typeof base.nodes) => xs.map((n) => [n.key, n.x, n.y, n.radius])
  expect(base.nodes).toHaveLength(65)
  expect(zoom.nodes.length).toBeGreaterThan(65)
  expect(points(zoom.nodes.filter((n) => !n.level))).toEqual(points(base.nodes))
  expect(render(65, size)).toEqual(base)
  expect(layout(gs, 1, 65, size)).toEqual(base)
  expect(new Set(zoom.nodes.map((n) => n.key)).size).toBe(zoom.nodes.length)
  for (const n of zoom.nodes) {
    expect(n.x).toBeGreaterThan(0)
    expect(n.y).toBeGreaterThan(0)
    expect(n.x).toBeLessThan(size.width)
    expect(n.y).toBeLessThan(size.height)
  }
  const keys = new Set(gs.flatMap((g) => g.path))
  expect(base.total).toBe(keys.size)
})
it('não inventa ramos quando o recorte fica vazio ou quando só há uma linha', () => {
  expect(layout([game('1', ['r', 'a'])], 2).nodes).toEqual([])
  const single = layout([game('1', ['r', 'a', 'b', 'c'])], 1, 150, { width: 360, height: 520 })
  expect(single.nodes.map((n) => n.key)).toEqual(['r', 'a', 'b', 'c'])
  expect(single.edges.map((e) => e.a + e.b)).toEqual(['ra', 'ab', 'bc'])
})
