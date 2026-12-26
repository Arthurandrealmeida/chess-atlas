import { Loading } from '../components/Loading'
import { readCamera, savePreference } from '../services/preferences'
import { PositionPanel } from './PositionPanel'
import { useMapLayout } from './useMapLayout'
import { useState, useEffect, useMemo, useRef } from 'react'
import {
  Search,
  Minus,
  Plus,
  Maximize,
  LocateFixed,
  SlidersHorizontal,
  List,
  Play,
  Pause,
} from 'lucide-react'
import { useApp, Header, Select, Modal, SearchBox, Empty } from '../app'
import { count, dateText, fold, key, lookup, percent, speeds, type Game } from '../types'
import { universeGames, type Vertex } from '../core/graph'
import { followPosition, visibleMap } from '../core/mapView'
import { Explorer } from './Explorer'
const modes = [
  'Aberturas',
  'Frequência',
  'Resultados',
  'Erros locais',
  'Favoritas',
  'Evolução temporal',
  'Precisão média',
]
function tone(n: Vertex, mode: string) {
  const v =
    mode === modes[2] ? n.win : mode === modes[3] ? n.error : mode === modes[6] ? n.acc : undefined
  if (mode === modes[1]) return 'hsl(159 56% ' + Math.min(85, 45 + Math.log2(n.count) * 6) + '%)'
  if (mode === modes[4]) return n.favorite ? '#88eac1' : '#606a78'
  if ([modes[2], modes[3], modes[6]].includes(mode))
    return v == null ? '#606a78' : (mode === modes[3] ? v < 10 : v >= 50) ? '#88eac1' : '#f18c76'
  return n.color
}
export default function Universe() {
  const { games, notes, params: q, set, p } = useApp(),
    [modal, open] = useState(''),
    [term, search] = useState(''),
    [playing, play] = useState(false)
  const [camera, move] = useState(() => readCamera(p.id))
  const [dx, dy, z] = camera,
    mode = q.mode || modes[0],
    color = q.color || '',
    map = q.view !== 'explore'
  const time = map && mode === modes[5] ? Number(q.t || 100) : 100
  const starts = useMemo(
    () =>
      [...new Set(games.map((g) => key(g.steps[0].fen)))].sort(
        (a, b) => Number(b.startsWith('rnbqkbnr/pppppppp')) - Number(a.startsWith('rnbqkbnr/pppppppp')),
      ),
    [games],
  )
  const startKey =
    q.start || key((q.ref ? games.find((g) => g.id === q.ref)?.steps[0].fen : '') || starts[0] || '')
  const filtered = useMemo(
    () => universeGames(games, { ...q, start: startKey, time: String(time) }),
    [games, startKey, q.speed, q.result, q.rating, q.ids, color, time, q.period],
  )
  const [focused, focusKey] = useState('')
  const [hover, point] = useState('')
  const detail = z >= 4.6 ? 3 : z >= 2.8 ? 2 : z >= 1.65 ? 1 : 0
  const { svg, width, height, base, pending, failure } = useMapLayout(
    map,
    filtered,
    notes,
    q,
    startKey,
    detail,
  )
  useEffect(() => {
    if (!map || !playing) return
    const timer = setTimeout(() => {
      if (time >= 100) play(false)
      else set({ t: String(time + 2) })
    }, 400)
    return () => clearTimeout(timer)
  }, [playing, time, map])
  useEffect(() => savePreference('sessionStorage', p.id + 'cam2', camera), [p.id, camera])
  const data = useMemo(
    () =>
      base && q.node
        ? followPosition(
            base,
            filtered,
            q.node,
            q.ref,
            Number(q.ply),
            q.root,
            new Set(notes.filter((n) => n.star).map((n) => n.game)),
            detail,
            Number(q.min) || 1,
            q.depth ? Number(q.depth) : undefined,
          )
        : base,
    [base, filtered, q.node, q.ref, q.ply, q.root, q.min, q.depth, notes, detail],
  )
  const visible = useMemo(
    () => data && visibleMap(data, camera, [focused, q.node]),
    [data, camera, focused, q.node],
  )
  const nodes = useMemo(() => new Map(data?.nodes.map((n) => [n.key, n])), [data])
  // Only pan when navigating to a position outside the unobstructed part of the screen.
  useEffect(() => {
    const selected = nodes.get(q.node)
    if (!map || !base?.nodes.length) return
    if (!selected) {
      // Closing a long continuation can remove the entire visible tail.
      move((cam) => (visibleMap(base, cam, []).nodes.length ? cam : [0, 0, 1]))
      return
    }
    const panel = document.querySelector('.universe aside')?.getBoundingClientRect().width ?? 0
    const usable = width - panel
    if (usable < 140) return
    move((cam) => {
      const [x, y, k] = cam,
        px = width / 2 + x + (selected.x - width / 2) * k,
        py = height / 2 + y + (selected.y - height / 2) * k
      const margin = Math.min(height / 4, 92)
      if (px > margin && px < usable - margin && py > margin && py < height - margin) return cam
      if (selected.x < 0 || selected.x > width || selected.y < 0 || selected.y > height)
        return [x + usable / 2 - px, y + height / 2 - py, k]
      return [
        x + Math.max(margin, Math.min(usable - margin, px)) - px,
        y + Math.max(margin, Math.min(height - margin, py)) - py,
        k,
      ]
    })
  }, [q.node, base, map, width, height])
  const focus = hover || q.node
  const active = new Set<string>()
  let cur = nodes.get(focus)
  while (cur && !active.has(cur.key)) {
    active.add(cur.key)
    cur = nodes.get(cur.parent || '')
  }
  const hot = nodes.get(hover)
  const hoverY = hot ? height / 2 + dy + (hot.y - height / 2) * z : 0
  const tipGap = hot ? Math.max(20, hot.radius * Math.sqrt(z) + 10) : 0
  const title = hot && (hot.label || hot.family || hot.name || (!hot.depth ? 'Posição inicial' : ''))
  const select = (n: Vertex) => {
    point('')
    set({ start: startKey, node: n.key, ref: n.ref, ply: String(n.ply) })
    open('')
  }
  const zoom = (s: number, px = 0, py = 0) =>
    move(([x, y, k]) => {
      const scale = Math.min(8, Math.max(0.45, k * s))
      return [px + ((x - px) * scale) / k, py + ((y - py) * scale) / k, scale]
    })
  const pointers = useRef(new Map<number, [number, number]>()),
    moved = useRef(false)
  const distance = () => {
    const [a, b] = [...pointers.current.values()]
    return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
  }
  const options = (k: string, label: string, items: (string | [string, string])[], v = '') => (
    <Select label={label} value={q[k] ?? v} items={items} onChange={(x) => set({ [k]: x })} />
  )
  const found = useMemo(() => {
    const res = new Map<string, { g: Game; i: number }>()
    if (modal !== 'Buscar posições') return res
    const needle = fold(term.trim().replace(/\d+\.+\s*/g, ''))
    for (const g of filtered) {
      let path = ''
      for (const [i, s] of g.steps.entries()) {
        path += ' ' + s.san
        if (!term || fold([s.book, path, key(s.fen)].join(' ')).includes(needle))
          res.set(key(s.fen), { g, i })
        if (res.size >= 100) return res
      }
    }
    return res
  }, [term, modal, filtered])
  return (
    <div className={map ? 'universe' : 'guide'}>
      <Header sub={map ? count(filtered.length) : undefined}>
        <div className="view-mode">
          {['Mapa', 'Explorar'].map((label, i) => (
            <button
              key={label}
              aria-pressed={map === !i}
              onClick={() => {
                play(false)
                set({ view: i ? 'explore' : 'map', start: startKey })
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {options(
          'color',
          'Cor',
          [
            ['white', 'Brancas'],
            ['black', 'Pretas'],
            ['', 'Ambas'],
          ],
          color,
        )}
        <button aria-label="Filtros do mapa" onClick={() => open('Filtros do mapa')}>
          <SlidersHorizontal />
        </button>
        <button aria-label="Buscar posições" onClick={() => open('Buscar posições')}>
          <Search />
        </button>
      </Header>
      {!map ? (
        <Explorer games={filtered} start={startKey} />
      ) : (
        <>
          {filtered.length > 0 && pending && (
            <div className="map-loading">
              <Loading title="Carregando mapa…" detail={pending} />
            </div>
          )}
          {failure && (
            <div role="alert" className="map-empty">
              Falha ao carregar o mapa.{' '}
              <button onClick={() => location.reload()}>Tentar novamente</button>
            </div>
          )}
          {q.root && (
            <button
              className="link reset"
              onClick={() => {
                move([0, 0, 1])
                set({ root: '' })
              }}
            >
              ← Mapa completo
            </button>
          )}
          {!filtered.length ? (
            <Empty>Sem partidas para os filtros atuais.</Empty>
          ) : (
            <svg
              className="map"
              ref={svg}
              data-total={data?.nodes.length}
              data-level={detail}
              aria-label="Mapa de posições"
              onPointerLeave={() => point('')}
              onWheel={(e) => {
                const b = e.currentTarget.getBoundingClientRect()
                zoom(
                  e.deltaY < 0 ? 1.12 : 1 / 1.12,
                  e.clientX - b.left - width / 2,
                  e.clientY - b.top - height / 2,
                )
              }}
              onPointerDown={(e) => {
                pointers.current.set(e.pointerId, [e.clientX, e.clientY])
                moved.current = false
                if (e.target === e.currentTarget) e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                const old = pointers.current.get(e.pointerId)
                if (!old) return
                const dist = distance(),
                  x = e.clientX - old[0],
                  y = e.clientY - old[1]
                if (Math.hypot(x, y) < 2 && !moved.current) return
                if (!moved.current) e.currentTarget.setPointerCapture(e.pointerId)
                moved.current = true
                pointers.current.set(e.pointerId, [e.clientX, e.clientY])
                if (dist) {
                  zoom(distance() / dist)
                  return
                }
                const scale = 1 / (e.currentTarget.getScreenCTM()?.a || 1)
                move(([a, b, k]) => [a + x * scale, b + y * scale, k])
              }}
              onPointerUp={(e) => pointers.current.delete(e.pointerId)}
              onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
              onLostPointerCapture={(e) => {
                if (e.target === e.currentTarget) pointers.current.delete(e.pointerId)
              }}
            >
              <g
                transform={
                  'translate(' +
                  (width / 2 + dx) +
                  ' ' +
                  (height / 2 + dy) +
                  ') scale(' +
                  z +
                  ') translate(' +
                  -width / 2 +
                  ' ' +
                  -height / 2 +
                  ')'
                }
              >
                {visible?.edges.map((e) => {
                  const alt = !e.tree && (q.node === e.a || q.node === e.b)
                  if (!e.tree && !q.trans && !alt) return null
                  const main = e.tree && active.has(e.a) && active.has(e.b),
                    b = nodes.get(e.b)!
                  return (
                    <path
                      key={e.a + '|' + e.b}
                      d={e.path}
                      fill="none"
                      className={e.tree ? 'limb' : 'alternate'}
                      stroke={main ? '#87EFCA' : alt ? '#A0F2DA' : b.color}
                      strokeWidth={(main ? 2.7 : b.preview ? 2.1 : alt ? 1.8 : e.weight) / Math.sqrt(z)}
                      strokeDasharray={e.tree ? undefined : 4 / z + ' ' + 4 / z}
                      opacity={
                        main || alt || b.preview
                          ? 1
                          : !e.tree
                            ? 0.37
                            : active.size
                              ? 0.34
                              : e.weight > 1.25
                                ? 0.88
                                : 0.74
                      }
                    />
                  )
                })}
                {visible?.nodes.map((n) => {
                  const selected = n.key === q.node,
                    on = active.has(n.key) || !!n.preview,
                    r = n.radius / Math.sqrt(z)
                  return (
                    <g
                      key={n.key}
                      transform={'translate(' + n.x + ' ' + n.y + ')'}
                      role="button"
                      tabIndex={0}
                      aria-label={[
                        n.san,
                        n.family || n.name || (!n.depth ? 'Posição inicial' : ''),
                        count(n.count),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      className="position-dot"
                      data-continuation={n.preview}
                      opacity={active.size && !on ? 0.56 : 1}
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse' && !e.buttons) point(n.key)
                      }}
                      onPointerLeave={() => point('')}
                      onFocus={() => {
                        focusKey(n.key)
                        point(n.key)
                      }}
                      onBlur={() => {
                        focusKey('')
                        point('')
                      }}
                      onClick={() => {
                        if (!moved.current) select(n)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          select(n)
                        }
                      }}
                    >
                      <circle r={Math.max(10 / z, r + 2 / z)} fill="transparent" />
                      {selected && (
                        <circle r={r + 4 / z} fill="none" stroke="#8CF2CC" strokeWidth={2 / z} />
                      )}
                      <circle className="dot" r={r} fill={n.depth ? tone(n, mode) : n.color} />
                      {n.label && hot !== n && (
                        <text
                          textAnchor="middle"
                          x={n.lx}
                          y={(n.ly || 0) + (n.font || 15) * 0.33}
                          fontSize={n.font}
                        >
                          {n.label}
                        </text>
                      )}
                    </g>
                  )
                })}
              </g>
              {hot && (
                <g
                  pointerEvents="none"
                  className="map-tip"
                  transform={
                    'translate(' +
                    Math.max(3, Math.min(width - 208, width / 2 + dx + (hot.x - width / 2) * z - 100)) +
                    ' ' +
                    Math.max(
                      0,
                      Math.min(
                        height - 52,
                        hoverY > tipGap + 52 ? hoverY - tipGap - 51 : hoverY + tipGap,
                      ),
                    ) +
                    ')'
                  }
                >
                  <rect width="204" height="51" rx="7" fill="#1B2330" stroke="#465465" />
                  <text textAnchor="middle" x="102" y="19" fontSize="13">
                    {(hot.san + '  ' + (title === hot.san ? hot.family : title)).trim().slice(0, 26)}
                  </text>
                  <text textAnchor="middle" x="102" y="39" fontSize="12">
                    {count(hot.count)} · {percent(hot.win)} vitórias
                  </text>
                </g>
              )}
            </svg>
          )}
          {!!filtered.length && data?.nodes.length === 0 && (
            <div className="map-empty" role="status">
              Nenhuma posição atende aos filtros do mapa.
              <button
                className="link"
                onClick={() => {
                  move([0, 0, 1])
                  set({ min: '', root: '', node: '' })
                }}
              >
                Restaurar a raiz e o mínimo de partidas
              </button>
            </div>
          )}
          <div className="zoom">
            {[List, Maximize, LocateFixed, Plus, Minus].map((Icon, i) => (
              <button
                className="icon"
                title={['Lista de posições', 'Tela cheia', 'Centralizar', 'Ampliar', 'Reduzir'][i]}
                key={i}
                onClick={() => {
                  if (i === 0) open('Buscar posições')
                  if (i === 1)
                    void (document.fullscreenElement
                      ? document.exitFullscreen()
                      : document.documentElement.requestFullscreen())
                  if (i === 2) move([0, 0, 1])
                  if (i > 2) zoom(i === 3 ? 1.25 : 0.8)
                }}
              >
                <Icon />
              </button>
            ))}
          </div>
          {mode === modes[5] && (
            <div className="timeline tools">
              <button
                onClick={() => {
                  if (time >= 100) set({ t: '0' })
                  play(!playing)
                }}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <input
                aria-label="Avanço"
                type="range"
                value={time}
                onChange={(e) => set({ t: e.target.value })}
              />
              {dateText(filtered[0]?.date)}
            </div>
          )}
          {q.node && <PositionPanel games={filtered} node={q.node} center={() => move([0, 0, 1])} />}
        </>
      )}
      {modal && (
        <Modal title={modal} close={() => open('')}>
          {modal === 'Buscar posições' ? (
            <>
              <SearchBox value={term} change={search} hint="Abertura, sequência ou FEN" />
              <small>Até 100 resultados. Refine a busca para localizar outras posições.</small>
              <div className="list">
                {[...found].map(([node, { g, i }]) => (
                  <button
                    key={node}
                    onClick={() => {
                      select({ key: node, ref: g.id, ply: i } as Vertex)
                      const n = nodes.get(node)
                      if (n) {
                        const scale = width > 780 ? Math.max(z, 1.6) : z
                        const usable = width > 780 ? width * 0.7 : width
                        move([
                          usable / 2 - width / 2 + (width / 2 - n.x) * scale,
                          (height / 2 - n.y) * scale * 0.77,
                          scale,
                        ])
                      }
                    }}
                  >
                    {g.steps[i].book} {lookup(g, i) || 'Início'}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {starts.length > 1 && (
                <Select
                  label="Posição inicial"
                  items={starts.map((s, i) => [
                    s,
                    i
                      ? 'Posição especial ' + i
                      : s.startsWith('rnbqkbnr/pppppppp')
                        ? 'Posição padrão'
                        : 'Posição inicial',
                  ])}
                  value={startKey}
                  onChange={(start) => set({ start, root: '', node: '', ref: '' })}
                />
              )}
              {map && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!!q.trans}
                    onChange={(e) => set({ trans: e.target.checked ? '1' : '' })}
                  />
                  Mostrar todas as transposições
                </label>
              )}
              {map && options('mode', 'Visualização', modes, modes[0])}
              {options('speed', 'Ritmo', [['', 'Todos os ritmos'], ...speeds])}
              {options('result', 'Resultado', [
                ['', 'Qualquer resultado'],
                'Vitória',
                'Empate',
                'Derrota',
              ])}
              {options('period', 'Período', [
                ['', 'Todo o histórico'],
                ['30', 'Últimos 30 dias'],
                ['90', 'Últimos 90 dias'],
              ])}
              {(
                [
                  ['rating', 'Rating mínimo', 0, 4000],
                  ['min', 'Partidas por posição', 1, 10000],
                  ['depth', 'Limite de meios-lances', '', 10000],
                ] as const
              )
                .filter(([k]) => map || k === 'rating')
                .map(([k, l, v, max]) => (
                  <label key={k}>
                    {l}
                    <input
                      type="number"
                      min={k === 'depth' ? 1 : 0}
                      placeholder={k === 'depth' ? 'Automático · até a divisão' : undefined}
                      max={max}
                      value={q[k] ?? v}
                      onChange={(e) => {
                        if (e.target.validity.valid) set({ [k]: e.target.value })
                      }}
                    />
                  </label>
                ))}
              {map && (
                <small>
                  {visible?.nodes.length} posições na tela. Deixe o limite vazio para seguir as linhas
                  até se separarem. Selecione um ponto para continuar até o fim da partida. As linhas
                  tracejadas ligam posições visíveis. Abra um ponto para conferir todas as chegadas. Em
                  resultados, menta indica ao menos 50% de vitórias. Em erros, menos de 10%. Cinza indica
                  ausência de dados.
                </small>
              )}
              <button className="primary" onClick={() => open('')}>
                {map ? 'Ver mapa' : 'Aplicar filtros'}
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
