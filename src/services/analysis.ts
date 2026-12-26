import { useRef, useState, useEffect } from 'react'
import { progress } from '../core/progress'
import { own } from '../types'
import { loss } from '../core/stats'
import { db, saveAnalysis } from './db'
import { Engine, config } from '../core/engine'
import type { Profile, Game, Analysis } from '../types'
export function useAnalysis(profile: Profile) {
  const ref = useRef<Engine | null>(null)
  const [status, setStatus] = useState('')
  const stop = () => {
    ref.current?.stop()
    ref.current = null
    setStatus('')
  }
  useEffect(
    () => () => {
      ref.current?.stop()
      ref.current = null
    },
    [],
  )
  async function run(games?: Game[]) {
    if (ref.current) return
    const engine = new Engine()
    ref.current = engine
    const level = profile.plan ?? 0,
      mode = config(level)
    const queue = games
      ? [
          ...new Set([
            ...games.filter((g) => !g.analysis?.complete || g.analysis.config !== mode).map((g) => g.id),
            ...(profile.queue ?? []),
          ]),
        ]
      : [...(profile.queue ?? [])]
    if (!queue.length) {
      stop()
      return
    }
    try {
      await db.profiles.update(profile.id, { queue })
      setStatus('Carregando Stockfish…')
      await engine.start()
      const total = queue.length,
        started = performance.now()
      while (queue.length && ref.current === engine) {
        const g = await db.games.get(queue[0])
        if (g && g.profile === profile.id) {
          const completed = total - queue.length
          const status = (label: string, i: number) =>
            setStatus(
              label +
                ' · ' +
                (i + 1) +
                ' / ' +
                g.steps.length +
                (total > 1
                  ? ' · ' +
                    progress(completed, total, performance.now() - started, 'partidas concluídas')
                  : ''),
            )
          const pending = (await db.checkpoints.get(g.id))?.analysis
          const a: Analysis =
            g.analysis?.complete && g.analysis.config === mode
              ? g.analysis
              : pending?.config === mode
                ? pending
                : g.analysis?.config === mode
                  ? g.analysis
                  : { config: mode, complete: false, points: {} }
          if (ref.current !== engine) return
          for (let i = 0; i < g.steps.length; i++) {
            if (a.points[i]) continue
            status('Stockfish', i)
            a.points[i] = await engine.search(g, i, level)
            if (ref.current !== engine) return
            if (i % 10 === 9) await db.checkpoints.put({ id: g.id, profile: g.profile, analysis: a })
          }
          // Keep the original search budget comparable. Only stable tactics become exercises.
          a.verified ??= {}
          const evaluated = { ...g, analysis: a }
          for (let i = 0; i < g.steps.length - 1; i++) {
            const best = a.points[i]
            if (
              !own(g, i) ||
              g.steps[i].mates ||
              !best.pv.length ||
              loss(evaluated, i) < 200 ||
              best.pv[0] === g.steps[i + 1].uci
            )
              continue
            status('Verificando tática', i)
            const check = await engine.search(g, i, level, undefined, true)
            if (check.pv[0] !== best.pv[0] || check.depth < 5) continue
            const after = await engine.search(g, i + 1, level, undefined, true)
            const points = { [i]: check, [i + 1]: after }
            if (loss({ ...g, analysis: { ...a, points } }, i) >= 200) a.verified[i] = check
          }
          a.complete = true
          if (ref.current !== engine) return
          await saveAnalysis(g, a)
        }
        if (ref.current !== engine) return
        queue.shift()
        await db.profiles.update(profile.id, { queue })
      }
    } catch (e) {
      if (ref.current === engine) alert(String(e))
    } finally {
      if (ref.current === engine) stop()
    }
  }
  return {
    run,
    status,
    stop,
    cancel: () => {
      stop()
      void db.transaction('rw', [db.profiles, db.checkpoints], async () => {
        await db.profiles.update(profile.id, { queue: [] })
        await db.checkpoints.where('profile').equals(profile.id).delete()
      })
    },
  }
}
