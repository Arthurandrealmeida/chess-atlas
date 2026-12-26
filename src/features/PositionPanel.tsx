import { useState } from 'react'
import { X } from 'lucide-react'
import { useApp } from '../app'
import { average, count, dateText, fmt, key, lookup, percent, rate, type Game } from '../types'
import { advanceFrom, locate, continuations, unique, record } from '../core/graph'
import { Board } from '../components/Board'
import { gameQuery } from './Explorer'
import { Star } from './Games'
import { Editor } from './Library'

export function PositionPanel({
  games,
  node,
  center,
}: {
  games: Game[]
  node: string
  center: () => void
}) {
  const { params: q, set, go } = useApp(),
    [edit, open] = useState(false)
  const hits = locate(games, node),
    refs = unique(hits.map((h) => h.g)),
    next = continuations(hits)
  const entrances = new Map<string, typeof hits>()
  for (const hit of hits)
    if (hit.i > 0) {
      const k = key(hit.g.steps[hit.i - 1].fen)
      if (!entrances.has(k)) entrances.set(k, [])
      entrances.get(k)!.push(hit)
    }
  const match =
    hits.find((h) => h.g.id === q.ref && h.i === Number(q.ply)) ??
    hits.find((h) => h.g.id === q.ref) ??
    hits[0]
  if (!match)
    return (
      <aside>
        <button className="link" onClick={() => set({ node: '' })}>
          Fechar posição fora dos filtros
        </button>
      </aside>
    )
  const { g, i } = match,
    [w, d, l] = record(refs),
    s = g.steps[i],
    mean = average(refs.map((g) => g.other)),
    acc = refs.map((g) => g.accuracy[g.side])
  const path = lookup(g, i)
  const forward = advanceFrom(match, next)
  const visit = (game: Game, ply: number) =>
    set({ node: key(game.steps[ply].fen), ref: game.id, ply: String(ply) })
  return (
    <aside className="stack">
      <div className="row">
        <h2>{s.book || s.san || 'Posição inicial'}</h2>
        <button aria-label="Fechar posição" onClick={() => set({ node: '' })}>
          <X />
        </button>
      </div>
      <Board fen={s.fen} last={s.uci} side={q.color === 'black' ? 'black' : 'white'} />
      <div className="map-steps">
        <button aria-label="Voltar um lance" disabled={!i} onClick={() => visit(g, i - 1)}>
          ← Voltar um lance
        </button>
        <button
          aria-label="Avançar um lance"
          disabled={!forward}
          title={forward?.g.steps[forward.i].san}
          onClick={() => forward && visit(forward.g, forward.i)}
        >
          Avançar um lance →
        </button>
      </div>
      <div className="row">
        <span>{path || 'Início'}</span>
        <Star g={g} i={i} />
      </div>
      <small>
        {count(refs.length)} · {hits.length} {hits.length === 1 ? 'visita' : 'visitas'}{' '}
        {refs.length < 20 ? '· Amostra pequena' : ''}
      </small>
      <div className="resultbar">
        {[w, d, l].map((v, j) => (
          <i key={j} style={{ flex: v }} />
        ))}
      </div>
      <span>
        {w} vitórias · {d} empates · {l} derrotas
      </span>
      <button className="primary" onClick={() => go('partidas', gameQuery(q, g, i))}>
        Ver partidas ({refs.length})
      </button>
      <div className="tools wrap">
        <button className="link" onClick={() => open(true)}>
          Salvar ou anotar
        </button>
        <button onClick={() => set({ view: 'explore' })}>Explorar no tabuleiro</button>
        <button
          onClick={() => {
            center()
            set({ root: node, node: '' })
          }}
        >
          Aprofundar
        </button>
      </div>
      {!next.length && <small>Fim das partidas nesta linha.</small>}
      {entrances.size > 1 && (
        <details>
          <summary>Transposições · {entrances.size} caminhos</summary>
          <div className="list">
            {[...entrances]
              .sort((a, b) => b[1].length - a[1].length)
              .map(([prev, arr]) => {
                const { g: from, i: ply } = arr[0]
                return (
                  <button
                    key={prev}
                    onClick={() => set({ node: prev, ref: from.id, ply: String(ply - 1) })}
                  >
                    <span>
                      {from.steps[ply - 1].book || from.opening}
                      <small>{lookup(from, ply)}</small>
                    </span>
                    <span>{arr.length}</span>
                  </button>
                )
              })}
          </div>
        </details>
      )}
      {next.length > 0 && (
        <div className="list">
          <small>Continuações · visitas · vitórias</small>
          {next.map((x) => (
            <button
              key={x.move}
              onClick={() => {
                const hit = x.refs.find((h) => h.g === g && h.i === i) ?? x.refs[0]
                visit(hit.g, hit.i + 1)
              }}
            >
              <strong>{x.move}</strong>
              <span>
                {x.refs.length} · {percent(rate(x.record[0], x.games.length))}
              </span>
            </button>
          ))}
        </div>
      )}
      <small>
        Oposição média {mean == null ? '—' : fmt(mean)} · {dateText(refs.at(-1)!.date, true)} a{' '}
        {dateText(refs[0].date, true)}
      </small>
      <small>
        Precisão média das partidas que passaram aqui · {percent(average(acc))} (
        {acc.filter((x) => x != null).length}/{refs.length})
      </small>
      {edit && <Editor g={g} ply={i} close={() => open(false)} />}
    </aside>
  )
}
