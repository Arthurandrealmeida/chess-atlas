import { useState, useMemo, useId } from 'react'
import { fmt } from '../types'
export type Point = { value?: number; label: string; tip?: string; open?: () => void }
export function Chart({
  points,
  area = false,
  unit = '',
  choose,
}: {
  points: Point[]
  area?: boolean
  unit?: string
  choose?: (a: number, b: number) => void
}) {
  const [focus, hover] = useState(-1),
    [start, drag] = useState(-1)
  const shade = useId()
  const values = useMemo(() => {
    let min = Infinity,
      max = -Infinity
    for (const { value } of points)
      if (value != null) {
        min = Math.min(min, value)
        max = Math.max(max, value)
      }
    return { min, max }
  }, [points])
  const { min, max } = values
  const empty = min === Infinity
  const step =
    [1, 2, 5, 10, 20, 25, 40, 50, 100, 200, 400, 800].find((n) => n >= (max - min) / 4) ?? 1000
  const lo = empty ? 0 : Math.floor(min / step) * step - (max === min ? step : 0),
    hi = empty ? 1 : Math.ceil(max / step) * step + (max === min ? step : 0)
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => hi - i * step)
  const x = (i: number) => (points.length < 2 ? 50 : (100 * i) / (points.length - 1)),
    y = (n: number) => (100 * (hi - n)) / (hi - lo)
  const path = useMemo(() => {
    let line = '',
      connected = false
    points.forEach((p, i) => {
      if (p.value == null) {
        connected = false
        return
      }
      line += (connected ? 'L' : 'M') + x(i) + ' ' + y(p.value)
      connected = true
    })
    return line
  }, [lo, hi, points])
  const visible = useMemo(
    () =>
      points.flatMap((p, i) => {
        const label =
          i === points.length - 1 ||
          (i % Math.ceil(points.length / (innerWidth < 700 ? 3 : area ? 5 : 8)) === 0 &&
            x(i) < (innerWidth < 700 ? 78 : 90))
        return label || !area ? [{ p, i, label }] : []
      }),
    [points, area],
  )
  if (empty) return <p className="empty">Nenhuma observação para este intervalo.</p>
  const point = points[focus]
  const pos = (e: React.PointerEvent) =>
    Math.max(
      0,
      Math.min(
        points.length - 1,
        Math.round(
          ((e.clientX - e.currentTarget.getBoundingClientRect().left) / e.currentTarget.clientWidth) *
            (points.length - 1),
        ),
      ),
    )
  return (
    <div className="chart" role="group" aria-label="Série temporal">
      <div
        className="plot"
        tabIndex={0}
        role="slider"
        aria-label="Inspecionar pontos com as setas. Enter abre a evidência."
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={Math.max(1, focus + 1)}
        aria-valuetext={point?.tip}
        onFocus={() => hover(0)}
        onBlur={() => hover(-1)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') hover(Math.min(focus + 1, points.length - 1))
          if (e.key === 'ArrowLeft') hover(Math.max(0, focus - 1))
          if (e.key === 'Enter') point?.open?.()
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag(pos(e))
          hover(pos(e))
        }}
        onPointerMove={(e) => hover(pos(e))}
        onPointerLeave={() => {
          if (start < 0) hover(-1)
        }}
        onPointerUp={(e) => {
          const i = pos(e)
          if (start === i) points[i].open?.()
          else if (start >= 0) choose?.(Math.min(i, start), Math.max(i, start))
          drag(-1)
        }}
      >
        {ticks.map((t) => (
          <div className="gridline" key={t} style={{ top: y(t) + '%' }}>
            <span>
              {fmt(t)}
              {unit}
            </span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={shade} x2="0" y2="1">
              <stop stopColor="#81ecc1" stopOpacity=".22" />
              <stop offset="1" stopColor="#81ecc1" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {area && points.length > 1 && <path fill={'url(#' + shade + ')'} d={path + 'L100 100H0Z'} />}
          <path
            d={path}
            fill="none"
            vectorEffect="non-scaling-stroke"
            stroke="currentColor"
            strokeWidth={area ? 2.2 : 3}
          />
        </svg>
        {area && point?.value != null && focus !== points.length - 1 && (
          <b style={{ left: x(focus) + '%', top: y(point.value) + '%' }} />
        )}
        {visible.map(({ p, i, label }) => (
          <span key={i}>
            {p.value != null && (!area || i === points.length - 1) && (
              <b style={{ left: x(i) + '%', top: y(p.value) + '%' }} />
            )}
            {label && (
              <span
                className="axis"
                style={{
                  left: x(i) + '%',
                  transform: 'translateX(-' + (i === 0 ? 0 : i === points.length - 1 ? 100 : 50) + '%)',
                }}
              >
                {p.label}
              </span>
            )}
          </span>
        ))}
        {point && (
          <div
            className="tooltip"
            style={{ left: x(focus) + '%', transform: 'translateX(-' + x(focus) + '%)' }}
          >
            {point.tip ?? point.label} · {point.value != null ? fmt(point.value) + unit : '—'}
          </div>
        )}
        {start >= 0 && choose && (
          <div
            className="region"
            style={{ left: x(Math.min(start, focus)) + '%', width: Math.abs(x(start) - x(focus)) + '%' }}
          />
        )}
      </div>
    </div>
  )
}
