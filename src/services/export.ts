import { makePgn, parsePgn, extend } from 'chessops/pgn'
import { line } from '../core/chess'
import { type Game, type Note } from '../types'
export function download(name: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
export function csv(gs: Game[]) {
  const escape = (v: unknown) =>
    '"' +
    String(v ?? '')
      .replace(/^([\s]*[=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"'
  return (
    '\ufeffData,Adversário,Resultado,Cor,Ritmo,Abertura,Rating,Precisão\r\n' +
    gs
      .map((g) =>
        [
          g.date ? new Date(g.date).toISOString() : '',
          g.opponent,
          g.result,
          g.side,
          g.speed,
          g.opening,
          g.rating,
          g.accuracy[g.side],
        ]
          .map(escape)
          .join(','),
      )
      .join('\r\n')
  )
}
export function exportPgn(games: Game[], notes: Note[]) {
  const byGame = new Map<string, Note[]>()
  for (const note of notes) {
    const group = byGame.get(note.game) ?? []
    group.push(note)
    byGame.set(note.game, group)
  }
  return games
    .map((g) => {
      const game = parsePgn(g.pgn)[0],
        nodes = [...game.moves.mainlineNodes()]
      for (const n of byGame.get(g.id) ?? []) {
        const item = n.ply > 0 ? nodes[n.ply - 1].data : game
        if (n.text || n.tags)
          item.comments = [
            ...(item.comments ?? []),
            [n.text, n.tags].filter(Boolean).join(' ').replace(/[{}]/g, ''),
          ]
        if (n.variation && n.ply === nodes.length) {
          item.comments = [...(item.comments ?? []), 'Continuação de estudo ' + n.variation]
        } else if (n.variation) {
          const branch = n.ply > 0 ? nodes[n.ply - 1] : game.moves
          extend(
            branch,
            line(g.steps[Math.max(n.ply, 0)].fen, n.variation.trim().split(/\s+/)).sans.map((san) => ({
              san,
            })),
          )
        }
      }
      return makePgn(game)
    })
    .join('\n\n')
}
