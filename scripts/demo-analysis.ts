import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { demo } from '../src/core/demo'
import { parseEntry } from '../src/core/import'
import { config } from '../src/core/engine'
import { line } from '../src/core/chess'
import type { Score, Analysis } from '../src/types'
const executable =
  process.env.BRAVE_PATH || 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'
const browser = await chromium.launch({
  executablePath: existsSync(executable) ? executable : undefined,
})
try {
  const pg = await browser.newPage()
  await pg.addInitScript({ content: 'globalThis.__name = fn=>fn' })
  await pg.goto('http://127.0.0.1:4173/')
  const matches = demo()
    .map((e) => parseEntry(e, 'demo', 'Atlas'))
    .filter((g) => g.steps.length === 5 && g.steps[0].end)
  const seen = new Map<string, Analysis>()
  for (const g of matches) {
    const fen = g.steps[0].fen,
      moves = g.steps.slice(1).map((s) => s.uci)
    const id = [fen, ...moves].join('|')
    if (seen.has(id)) continue
    const logs = await pg.evaluate(
      async ({ fen, moves }) => {
        const w = new Worker('/engine/stockfish-19-lite-single.js')
        function send(s: string, until: string) {
          return new Promise<string[]>((resolve, reject) => {
            const arr: string[] = []
            const timer = setTimeout(() => reject(Error('timeout')), 15000)
            w.onmessage = (e) => {
              arr.push(e.data)
              if (String(e.data).startsWith(until)) {
                clearTimeout(timer)
                resolve(arr)
              }
            }
            w.postMessage(s)
          })
        }
        await send('uci', 'uciok')
        w.postMessage('setoption name Hash value 16')
        w.postMessage('setoption name MultiPV value 1')
        await send('isready', 'readyok')
        const results = []
        for (let i = 0; i <= moves.length; i++) {
          w.postMessage('ucinewgame')
          w.postMessage('position fen ' + fen + (i ? ' moves ' + moves.slice(0, i).join(' ') : ''))
          results.push(await send('go nodes 4000', 'bestmove'))
        }
        w.terminate()
        return results
      },
      { fen, moves },
    )
    const points: Record<number, Score> = {}
    for (const [i, arr] of logs.entries()) {
      const found = arr
        .reverse()
        .map((x) => /depth (\d+).*score (cp|mate) (-?\d+).* pv (.+)/.exec(x))
        .find((x) => x && !/bound/.test(x[0]))!
      const pv = found[4].trim().split(' ').slice(0, 6)
      line(g.steps[i].fen, pv)
      points[i] = { depth: +found[1], [found[2]]: +found[3] * (i % 2 ? -1 : 1), pv }
    }
    seen.set(id, { points, config: config(0), complete: true })
  }
  if (!seen.size) throw Error('Dados de exemplo ausentes')
  console.log('Finais avaliados', matches.length, 'linhas únicas', seen.size)
  writeFileSync('src/core/sample.json', JSON.stringify(Object.fromEntries(seen)))
} finally {
  await browser.close()
}
