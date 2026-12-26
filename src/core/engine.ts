import { key, type Game, type Score } from '../types'
import { position, line } from './chess'
export const plans = ['Econômico', 'Equilibrado', 'Profundo']
export const budgets = [4000, 18000, 80000]
export const config = (level = 0) =>
  'Stockfish 19.0.2 lite-single · NNUE embutida · 1T · 16 MB · PV1 · ' + budgets[level] + ' nós'
export const scoreText = (s?: Score) =>
  s?.mate != null
    ? 'Mate ' + s.mate
    : s?.cp != null
      ? (s.cp / 100).toLocaleString('pt-BR', { signDisplay: 'exceptZero' })
      : '—'
export class Engine {
  worker = new Worker('/engine/stockfish-19-lite-single.js')
  abort?: () => void
  stop() {
    this.abort?.()
    this.worker.terminate()
  }
  private request(cmd: string, until: string) {
    return new Promise<string[]>((resolve, reject) => {
      const lines: string[] = []
      const fail = (msg: string) => {
        clearTimeout(timer)
        reject(Error(msg))
      }
      const timer = setTimeout(() => fail('Stockfish não respondeu no prazo.'), 25000)
      this.abort = () => fail('Análise interrompida')
      this.worker.onerror = (event) => {
        event.preventDefault()
        fail('Stockfish indisponível. Confira o cache local.')
      }
      this.worker.onmessage = (e) => {
        const str = String(e.data)
        lines.push(str)
        if (str.startsWith(until)) {
          clearTimeout(timer)
          resolve(lines)
        }
      }
      this.worker.postMessage(cmd)
    })
  }
  async start() {
    await this.request('uci', 'uciok')
    this.worker.postMessage('setoption name Hash value 16')
    this.worker.postMessage('setoption name MultiPV value 1')
    await this.request('isready', 'readyok')
  }
  async search(g: Game, i: number, level = 0, extra?: string, critical = false): Promise<Score> {
    const fen = extra ? line(g.steps[i].fen, [extra]).fen : g.steps[i].fen
    const p = position(fen)
    const sign = p.turn === 'white' ? 1 : -1
    if (p.isCheckmate()) return { mate: -sign, depth: 0, pv: [] }
    if (
      p.isStalemate() ||
      p.isInsufficientMaterial() ||
      p.halfmoves >= 100 ||
      g.steps.slice(0, i + (extra ? 1 : 0)).filter((x) => key(x.fen) === key(fen)).length >= 2
    )
      return { cp: 0, pv: [], depth: 0 }
    const history = g.steps.slice(1, i + 1).map((s) => s.uci)
    if (extra) history.push(extra)
    this.worker.postMessage('ucinewgame')
    this.worker.postMessage(
      'position fen ' + g.steps[0].fen + (history.length ? ' moves ' + history.join(' ') : ''),
    )
    const nodes = critical ? Math.max(18000, budgets[level] * 2) : budgets[level]
    const logs = await this.request('go nodes ' + nodes, 'bestmove')
    for (const l of logs.reverse()) {
      const score = l.match(/depth (\d+).*score (cp|mate) (-?\d+).* pv (.+)/)
      if (!score || /upperbound|lowerbound/.test(l)) continue
      const pv = score[4].trim().split(' ').slice(0, 6)
      line(fen, pv)
      return { depth: +score[1], [score[2]]: +score[3] * sign, pv }
    }
    throw Error('Sem avaliação verificável')
  }
}
export function equivalent(before: Score, after: Score, side: string) {
  const f = side === 'white' ? 1 : -1
  if (before.mate != null || after.mate != null)
    return (
      after.mate != null &&
      after.mate * f > 0 &&
      (before.mate == null || Math.abs(after.mate) <= Math.abs(before.mate))
    )
  return before.cp != null && after.cp != null && (before.cp - after.cp) * f <= 35
}
