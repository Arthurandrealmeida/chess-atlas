import type { Game } from '../types'

export function mergeGame(existing: Game | undefined, incoming: Game) {
  if (!existing) return incoming
  if (
    existing.white.toLowerCase() !== incoming.white.toLowerCase() ||
    existing.black.toLowerCase() !== incoming.black.toLowerCase() ||
    existing.side !== incoming.side ||
    existing.result !== incoming.result ||
    existing.steps.length !== incoming.steps.length ||
    existing.steps.some((s, i) => s.uci !== incoming.steps[i].uci || s.fen !== incoming.steps[i].fen)
  )
    throw Error('Identidade ou lances divergentes')
  const best = incoming.pgn.length > existing.pgn.length ? incoming : existing
  const attached = [
    ...new Set([...(existing.attached ?? []), ...(incoming.attached ?? []), existing.pgn, incoming.pgn]),
  ].filter((t) => t !== best.pgn)
  return {
    ...existing,
    ...Object.fromEntries(Object.entries(incoming).filter(([, v]) => v !== undefined && v !== '')),
    pgn: best.pgn,
    attached,
    source: existing.source === 'Chess.com' ? existing.source : incoming.source,
    accuracy: { ...existing.accuracy, ...incoming.accuracy },
    accuracySource: Object.keys(incoming.accuracy).length
      ? incoming.accuracySource
      : existing.accuracySource,
    steps: incoming.steps.map((s, i) => ({
      ...s,
      eval: s.eval ?? existing.steps[i].eval,
      comment: s.comment ?? existing.steps[i].comment,
      clock: s.clock ?? existing.steps[i].clock,
    })),
    analysis: existing.analysis ?? incoming.analysis,
  }
}
