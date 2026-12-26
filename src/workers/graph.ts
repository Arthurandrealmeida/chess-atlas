import { prepareTree } from '../core/tree'
import type { GraphGame } from '../core/graph'

let render: ReturnType<typeof prepareTree>
let count = 0,
  root = '',
  windowKey = ''
type Anchors = Map<string, { x: number; y: number }>
let anchors: Anchors | undefined, current: Anchors | undefined
const cache = new Map<number, ReturnType<typeof render>>()
type Request = { job: number } & (
  | { games: GraphGame[]; root: string; min: number }
  | { width: number; height: number; cap: number; detail: number }
)

// Both messages must wait on the same promise. Separate dynamic imports can
// resolve out of order, letting the viewport arrive before the tree exists.
let catalogue: Promise<typeof import('../core/openings')> | undefined
self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const { book: openings } = await (catalogue ??= import('../core/openings'))
    const variant = (key: string) =>
      openings[key]?.[1]
        .split(': ')[1]
        ?.replace(/ Variation\b/g, '')
        .replace(/ Defense\b/g, '')

    if ('games' in data) {
      const games: GraphGame[] = data.games
      const small = root === data.root && Math.abs(count - games.length) <= Math.max(5, count * 0.1)
      anchors = small ? current : undefined
      current = undefined
      const { job } = data
      const start = performance.now()
      render = prepareTree(games, data.min, (done) =>
        postMessage({ job, done, total: games.length, elapsed: performance.now() - start }),
      )
      postMessage({ job, done: games.length, total: games.length })
      count = games.length
      root = data.root
      cache.clear()
      return
    }
    const { width, height, cap, detail } = data
    if (windowKey !== width + 'x' + height) {
      windowKey = width + 'x' + height
      cache.clear()
      anchors = current = undefined
    }
    let result = cache.get(detail)
    if (!result) {
      result = render(cap, { width, height, detail, anchors, variant })
      cache.set(detail, result)
      if (!current)
        current = new Map(result.nodes.filter((n) => !n.level).map((n) => [n.key, { x: n.x, y: n.y }]))
    }
    postMessage({ job: data.job, result })
  } catch (error) {
    postMessage({ job: data.job, error: String(error) })
  }
}
