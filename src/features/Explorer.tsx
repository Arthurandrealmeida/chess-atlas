import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronRight, RotateCcw } from 'lucide-react'
import { useApp, Empty, type Params } from '../app'
import { Board } from '../components/Board'
import { count, key, lookup, fmt, type Game } from '../types'
import { locate, continuations, unique, record, advanceFrom } from '../core/graph'
import { Star, Rows } from './Games'
import { Editor } from './Library'
export function gameQuery(q: Params, g: Game, i: number): Params {
  const { color, speed, result, rating, period, ids, t, mode, view } = q
  return {
    universe: '1',
    node: key(g.steps[i].fen),
    start: key(g.steps[0].fen),
    ref: g.id,
    ply: String(i),
    label: g.steps[i].book || lookup(g, i) || 'Posição inicial',
    color: color || '',
    speed: speed || '',
    result: result || '',
    rating: rating || '',
    period: period || '',
    ids: ids || '',
    time: view !== 'explore' && mode === 'Evolução temporal' ? t || '100' : '100',
  }
}
const opening: Record<string, string> = {
  e4: 'Peão do Rei',
  d4: 'Peão da Dama',
  c4: 'Inglesa',
  Nf3: 'Réti',
}
export function Explorer({ games, start }: { games: Game[]; start: string }) {
  const { params: q, set, go } = useApp()
  const node = q.node || start
  const [message, report] = useState('')
  const [edit, open] = useState(false)
  const { hits, refs, choices, plies, score } = useMemo(() => {
    const hits = locate(games, node)
    const refs = unique(hits.map((x) => x.g))
    const plies = new Map<string, number>()
    for (const { g, i } of hits)
      if (!plies.has(g.id) || (q.ref === g.id && q.ply === String(i))) plies.set(g.id, i)
    return { hits, refs, choices: continuations(hits), plies, score: record(refs) }
  }, [games, node, q.ref, q.ply])
  const match = hits.find((x) => x.g.id === q.ref && String(x.i) === q.ply) ?? hits[0]
  if (!match)
    return (
      <Empty>
        {games.length
          ? 'Esta posição não aparece no recorte atual.'
          : 'Sem partidas para os filtros atuais.'}
        <button className="link" onClick={() => go('universo', { view: 'explore' }, true)}>
          Voltar ao início e limpar filtros
        </button>
      </Empty>
    )
  const { g, i } = match,
    s = g.steps[i]
  const visit = (game: Game, ply: number) => {
    report('')
    set({ node: ply ? key(game.steps[ply].fen) : '', ref: game.id, ply: String(ply), start })
  }
  const follow = (c: (typeof choices)[number]) => {
    const h = c.refs.find((x) => x.g === g && x.i === i) ?? c.refs[0]
    visit(h.g, h.i + 1)
  }
  const forward = advanceFrom(match, choices)
  const view = () => go('partidas', gameQuery(q, g, i))
  const [w, d, l] = score
  const filters = [
    q.speed,
    q.result,
    q.rating && 'Rating ≥ ' + q.rating,
    q.period && q.period + ' dias',
    q.ids && 'Seleção',
  ].filter(Boolean)
  return (
    <>
      {filters.length > 0 && (
        <button className="link small" onClick={() => go('universo', { view: 'explore' }, true)}>
          {filters.join(' · ')} · Limpar filtros ×
        </button>
      )}
      <div className="explore">
        <div className="position">
          <Board
            key={node}
            fen={s.fen}
            side={q.color === 'black' ? 'black' : 'white'}
            last={s.uci}
            move={(uci) => {
              const c = choices.find((x) => x.refs[0].g.steps[x.refs[0].i + 1].uci === uci)
              if (c) follow(c)
              else report('Nenhuma partida com esse lance.')
            }}
          />
          <div className="row">
            <button disabled={!i} onClick={() => visit(g, i - 1)}>
              <ArrowLeft /> Voltar um lance
            </button>
            <button
              disabled={!forward}
              title={forward?.g.steps[forward.i].san}
              onClick={() => forward && visit(forward.g, forward.i)}
            >
              Avançar um lance <ArrowRight />
            </button>
          </div>
          <div className="row">
            <button aria-label="Reiniciar posição" onClick={() => visit(g, 0)} disabled={!i}>
              <RotateCcw />
            </button>
            <button className="link" onClick={() => open(true)}>
              Anotar
            </button>
            <Star g={g} i={i} />
          </div>
        </div>
        <div className="branches">
          <div className="row wrap">
            <h1>{s.book || (!i ? 'Posição inicial' : 'Após ' + s.san)}</h1>
            <button className="link" onClick={view}>
              Ver {count(refs.length)} <ArrowRight />
            </button>
          </div>
          {i > 0 && (
            <div className="trail">
              <button onClick={() => visit(g, 0)}>Início</button>
              {i > 10 && <span>…</span>}
              {g.steps.slice(Math.max(1, i - 9), i + 1).map((step, k) => {
                const ply = Math.max(1, i - 9) + k
                return (
                  <button
                    key={ply}
                    aria-current={ply === i ? 'step' : undefined}
                    onClick={() => visit(g, ply)}
                  >
                    {step.san}
                  </button>
                )
              })}
            </div>
          )}
          <small className="summary">
            <span className="up">{fmt(w)} vitórias</span> · {fmt(d)} empates ·{' '}
            <span className="down">{fmt(l)} derrotas</span>
          </small>
          <div role="status" className={message ? 'down' : ''}>
            {message ||
              (s.fen.split(' ')[1] === 'w' ? 'Brancas' : 'Pretas') +
                ' jogam' +
                (choices.length ? ' · Escolha um lance' : ' · Fim do histórico')}
          </div>
          {choices.length > 0 && (
            <div className="branch-list" key={node}>
              <div className="branch">
                <span>Lance</span>
                <span>Partidas</span>
                <span>Vitórias / Empates / Derrotas</span>
              </div>
              {choices.map((c) => {
                const h = c.refs[0],
                  step = h.g.steps[h.i + 1]
                const name =
                  (!i && start.startsWith('rnbqkbnr/pppppppp') && opening[c.move]) ||
                  (step.book !== s.book ? step.book : '')
                return (
                  <button
                    className="branch"
                    key={c.move}
                    aria-label={'Seguir ' + c.move + ' · ' + count(c.games.length)}
                    onClick={() => follow(c)}
                  >
                    <span>
                      <b>{c.move}</b>
                      {name && <small>{name}</small>}
                    </span>
                    <span>{fmt(c.games.length)}</span>
                    <span className="outcomes">
                      <span className="resultbar">
                        {c.record.map((n, j) => (
                          <i key={j} style={{ flex: n }} />
                        ))}
                      </span>
                      <small>{c.record.map((n) => fmt(n)).join(' / ')}</small>
                    </span>
                    <ChevronRight />
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
      <div className="row previews">
        <h2>Partidas nesta posição</h2>
        <button className="link" onClick={view}>
          Ver todas ({fmt(refs.length)}) <ArrowRight />
        </button>
      </div>
      <Rows games={refs.slice(0, 6)} plies={plies} />
      {edit && <Editor g={g} ply={i} close={() => open(false)} />}
    </>
  )
}
