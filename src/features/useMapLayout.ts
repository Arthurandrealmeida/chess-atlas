import { useEffect, useState, useRef } from 'react'
import { duration, progress } from '../core/progress'
import { mapGames, type layout } from '../core/graph'
import { count, type Game, type Note } from '../types'
import type { Params } from '../routing'
import { readMapTime, savePreference } from '../services/preferences'

export function useMapLayout(
  map: boolean,
  filtered: Game[],
  notes: Note[],
  q: Params,
  startKey: string,
  detail: number,
) {
  const [base, draw] = useState<ReturnType<typeof layout>>()
  const svg = useRef<SVGSVGElement>(null),
    worker = useRef<Worker | null>(null)
  const request = useRef(0),
    ready = useRef(0),
    started = useRef(0)
  const viewport = useRef({ width: 0, height: 0, cap: 0, detail: 0 })
  const [pending, report] = useState(''),
    [failure, fail] = useState(false)
  const [size, resize] = useState({ width: 0, height: 0 })
  const nonempty = !!filtered.length
  useEffect(() => {
    if (!map || !svg.current) return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      resize({ width: Math.round(width), height: Math.round(height) })
    })
    ro.observe(svg.current)
    return () => ro.disconnect()
  }, [map, nonempty])
  const { width, height } = size
  const cap = Math.min(205, Math.max(55, Math.round((width * height) / 8400)))
  useEffect(() => {
    if (!map) return
    const w = new Worker(new URL('../workers/graph.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onerror = () => {
      fail(true)
      report('')
    }
    w.onmessage = ({ data }) => {
      if (data.job !== request.current) return
      if (data.error) {
        fail(true)
        report('')
        return
      }
      if (data.result) {
        if (started.current) {
          const elapsed = performance.now() - started.current
          const last = readMapTime()
          savePreference('sessionStorage', 'atlas-map-mean', last ? last * 0.7 + elapsed * 0.3 : elapsed)
          started.current = 0
        }
        draw(data.result)
        report('')
      } else if (data.done === data.total) report('Organizando os ramos…')
      else report(progress(data.done, data.total, data.elapsed))
    }
    return () => {
      worker.current = null
      w.terminate()
    }
  }, [map])
  useEffect(() => {
    if (!map || !filtered.length) return
    const stars = new Set(notes.filter((n) => n.star).map((n) => n.game)),
      depth = q.depth ? Number(q.depth) : undefined
    const job = ++request.current
    started.current = performance.now()
    fail(false)
    const mean = readMapTime()
    report(
      count(filtered.length) + (mean ? ' · Tempo médio de ' + duration(mean) : ' · Calculando tempo…'),
    )
    const build = () => {
      const games = mapGames(filtered, stars, q.root, depth)
      worker.current?.postMessage({ job, games, min: +q.min || 1, root: q.root || startKey })
      ready.current = job
      if (viewport.current.width && viewport.current.height)
        worker.current?.postMessage({ job, ...viewport.current })
    }
    // Let the spinner paint before preparing a large selection on the main thread.
    const timer = setTimeout(build, filtered.length >= 500 ? 32 : 0)
    return () => clearTimeout(timer)
  }, [filtered, q.root, q.min, q.depth, notes, map, startKey])
  useEffect(() => {
    viewport.current = { width, height, cap, detail }
    if (map && nonempty && width && height && ready.current === request.current)
      worker.current?.postMessage({ job: request.current, ...viewport.current })
  }, [map, width, height, detail, cap, filtered, q.root, q.min, q.depth, notes])
  return { svg, width, height, base, pending, failure }
}
