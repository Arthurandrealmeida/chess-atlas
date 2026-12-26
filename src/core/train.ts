import { key, noteId, own, type Game, type Attempt } from '../types'
import { loss, relative } from './stats'
export function questions(games: Game[], history: Attempt[], force = false, only?: number) {
  const items = [],
    seen = new Set<string>(),
    attempts = new Map(history.map((a) => [a.id, a]))
  for (const g of games)
    for (let i = 0; i < g.steps.length - 1; i++) {
      if (only != null && only !== i) continue
      if (!g.steps[i].mates?.length && !g.analysis?.verified?.[i]) continue
      const s = g.steps[i],
        id = noteId(g, i),
        old = attempts.get(id)
      const k = key(s.fen)
      if (!own(g, i) || seen.has(k)) continue
      const mate = s.mates?.length && !s.mates.includes(g.steps[i + 1].uci)
      const a = g.analysis?.verified?.[i],
        drop = loss(g, i)
      if (
        !mate &&
        (!g.analysis?.complete ||
          !a?.pv.length ||
          a.depth < 5 ||
          drop < 200 ||
          a.pv[0] === g.steps[i + 1].uci ||
          s.mates?.length)
      )
        continue
      seen.add(k)
      if (!force && old && old.due > Date.now()) continue
      const v = relative(g, i) ?? 0,
        theme = mate
          ? 'Mate em um'
          : s.end
            ? 'Final'
            : v < 0
              ? 'Defesa'
              : v >= 200
                ? 'Conversão'
                : 'Tática'
      items.push({
        g,
        i,
        id,
        theme,
        difficulty: mate ? 'Direta' : (a?.pv.length || 0) > 4 ? 'Longa' : 'Curta',
        solutions: mate ? s.mates! : a!.pv.slice(0, 1),
        pv: mate ? [s.mates![0]] : a!.pv,
        priority: (old ? 10000 : 0) + (mate ? 2000 : Math.min(1000, drop)),
      })
    }
  items.sort((a, b) => b.priority - a.priority)
  // Vencimentos primeiro. Intercale os temas inéditos preservando a prioridade de cada tema.
  const reviews = items.filter((t) => attempts.has(t.id))
  const themes = new Map<string, typeof items>()
  for (const t of items) {
    if (attempts.has(t.id)) continue
    const queue = themes.get(t.theme) ?? []
    queue.push(t)
    themes.set(t.theme, queue)
  }
  const result = reviews.slice()
  for (let i = 0; result.length < items.length; i++)
    for (const queue of themes.values()) if (queue[i]) result.push(queue[i])
  return result
}
export function schedule(stage: number, clean: boolean, now = Date.now()) {
  const next = clean ? Math.min(4, stage + 1) : 0
  return { stage: next, due: now + [1, 3, 7, 14, 30][next] * 86400000 }
}
