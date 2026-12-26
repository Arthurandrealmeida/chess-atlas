import { Bookmark, SlidersHorizontal, ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Empty, Header, Modal, SearchBox, Select, useApp } from '../app'
import { Avatar } from '../components/Avatar'
import { dateText, fold, key, noteId, percent, sides, speeds, type Game } from '../types'
import { saveNote } from '../services/db'
import { locate, universeGames, unique } from '../core/graph'
import { metrics } from '../core/stats'
import { usePeriod } from './Evolution'
export function Star({ g, i = -1 }: { g: Game; i?: number }) {
  const { notes } = useApp(),
    star = notes.find((n) => n.id === noteId(g, i))?.star
  return (
    <button
      className={'icon ' + (star ? 'up' : '')}
      aria-label={star ? 'Remover dos favoritos' : 'Favoritar'}
      aria-pressed={!!star}
      onClick={() => saveNote(g, i, { star: !star })}
    >
      <Bookmark fill={star ? '#88eac125' : 'none'} />
    </button>
  )
}
export function Rows({
  games,
  plies,
  profile,
}: {
  games: Game[]
  plies?: Map<string, number>
  profile?: string
}) {
  const { go, params: q, set } = useApp()
  const pages = Math.ceil(games.length / 60)
  const current = Math.max(1, Math.min(pages, Math.floor(Number(q.pg) || 1)))
  const start = (current - 1) * 60
  const change = (n: number) => {
    set({ pg: String(n) })
    window.scrollTo(0, 0)
  }
  const pager = pages > 1 && (
    <div className="pager">
      <button disabled={current <= 1} onClick={() => change(current - 1)}>
        ← Anterior
      </button>
      <Select
        label="Página"
        value={String(current)}
        items={Array.from(
          { length: pages },
          (_, i) => [String(i + 1), i + 1 + ' de ' + pages] as [string, string],
        )}
        onChange={(n) => change(Number(n))}
      />
      <button disabled={current >= pages} onClick={() => change(current + 1)}>
        Próxima →
      </button>
    </div>
  )
  return !games.length ? (
    <Empty>Nenhuma partida encontrada.</Empty>
  ) : (
    <div className="games">
      {pager}
      <div className="game labels">
        <span>Adversário</span>
        <span>Abertura</span>
        <span>Resultado</span>
        <span>Ritmo</span>
        <span>Data</span>
      </div>
      {games.slice(start, start + 60).map((g) => {
        const tc = g.tc.match(/^\d+(?:\+\d+)?$/) ? g.tc.split('+').map(Number) : null
        const result = profile
          ? g.result === 'Vitória'
            ? 'Derrota'
            : g.result === 'Derrota'
              ? 'Vitória'
              : 'Empate'
          : g.result
        return (
          <div
            key={g.id}
            className="game"
            onClick={(e) => {
              if (!(e.target as HTMLElement).closest('button'))
                go('replay', { id: g.id, ply: String(plies?.get(g.id) ?? 0) })
            }}
          >
            <button onClick={() => go('replay', { id: g.id, ply: String(plies?.get(g.id) ?? 0) })}>
              <Avatar name={profile || g.opponent} lookup={g.source === 'Chess.com'} />
              <span>
                {profile || g.opponent}
                <small>
                  {g.other ?? '—'} · {sides[g.side]}
                </small>
                <small className="mobile-date">
                  {dateText(g.date)} · {g.speed}
                </small>
              </span>
            </button>
            <span title={g.line}>{g.opening}</span>
            <span>
              <i className={result === 'Vitória' ? 'up' : result === 'Derrota' ? 'down' : ''} />
              {result}
              <small>{g.accuracy[g.side] != null && 'Precisão ' + percent(g.accuracy[g.side])}</small>
            </span>
            <span>{tc ? tc[0] / 60 + (tc[1] ? '+' + tc[1] : ' min') : g.speed}</span>
            <span>{dateText(g.date)}</span>
            <Star g={g} />
          </div>
        )
      })}
      {pager}
    </div>
  )
}
export default function Games() {
  const { games, go, back, params: q, set: update, notes } = useApp(),
    [open, toggle] = useState(false)
  const set = (values: Record<string, string>) => update({ ...values, pg: '' })
  const { calc, before, now } = usePeriod()
  const plies = new Map<string, number>()
  let subset = games,
    label = ''
  if (q.metric && metrics[Number(q.metric)]) {
    const hits = calc(q.which === 'before' ? before : now, +q.metric).cases.filter(
      (x) => !q.what || x.yes === (q.what === 'yes'),
    )
    hits.forEach((x) => {
      if (!plies.has(x.g.id)) plies.set(x.g.id, x.i)
    })
    subset = games.filter((g) => plies.has(g.id))
    label = metrics[+q.metric]?.[0]
  } else if (q.node) {
    const hits = locate(q.universe ? universeGames(games, q) : games, q.node)
    for (const { g, i } of hits)
      if (!plies.has(g.id) || (g.id === q.ref && String(i) === q.ply)) plies.set(g.id, i)
    subset = unique(hits.map((x) => x.g))
    label = q.label || 'Posição selecionada'
  }
  if (q.ids) {
    const ids = new Set(q.ids.split(','))
    subset = subset.filter((g) => ids.has(g.id))
    label = q.label
  }
  const starred = new Set(notes.filter((n) => n.star).map((n) => n.game))
  const search = fold(q.search || '')
  const termination = fold(q.termination || '')
  const gs = subset.filter(
    (g) =>
      (!q.search || fold(g.opponent + ' ' + g.opening + ' ' + g.line).includes(search)) &&
      (!q.result || g.result === q.result) &&
      (!q.speed || q.speed === g.speed) &&
      (!q.color || q.color === g.side) &&
      (!q.star || starred.has(g.id)) &&
      (!q.min || (g.other && g.other >= +q.min)) &&
      (!q.max || (g.other && g.other <= +q.max)) &&
      (!q.termination || fold(g.end).includes(termination)) &&
      (!q.seq ||
        g.steps
          .map((s) => s.san)
          .join(' ')
          .includes(q.seq) ||
        g.steps.some((x) => key(x.fen) === key(q.seq))) &&
      (!q.from || g.date >= Date.parse(q.from + 'T00:00')) &&
      (!q.to || g.date <= Date.parse(q.to + 'T23:59:59')) &&
      (!q.duration || (g.duration != null && g.duration <= +q.duration * 60)) &&
      (!q.analysis ||
        (q.analysis === 'local'
          ? g.analysis?.complete
          : q.analysis === 'acc'
            ? g.accuracy[g.side] != null
            : g.accuracy[g.side] == null)) &&
      (!q.kind ||
        (q.kind === 'bots' ? g.bot : q.kind === 'casual' ? g.rated === false : g.rated && !g.bot)),
  )
  if (q.sort === 'old') gs.reverse()
  if (q.sort === 'rating') gs.sort((a, b) => (b.other || 0) - (a.other || 0))
  const select = (k: string, label: string, items: (string | [string, string])[]) => (
    <Select
      label={label}
      items={[['', label], ...items]}
      value={q[k] || ''}
      onChange={(x) => set({ [k]: x })}
    />
  )
  return (
    <>
      <Header />
      {label && (
        <button
          className="link"
          onClick={() => back(q.fromRival ? 'adversarios' : q.node ? 'universo' : 'estatisticas')}
        >
          <ArrowLeft /> Voltar {q.fromRival ? 'a Adversários' : q.node ? 'ao Universo' : ''}
        </button>
      )}
      <h1 className="page-title">
        {label || 'Minhas partidas'} {label && '· ' + gs.length}
      </h1>
      <div className="row filters">
        <SearchBox value={q.search || ''} change={(search) => set({ search })} />
        <div className="tools">
          {select('speed', 'Ritmo', speeds)}
          {select('result', 'Resultado', ['Vitória', 'Derrota', 'Empate'])}
          <button aria-label="Mais filtros" className="icon" onClick={() => toggle(true)}>
            <SlidersHorizontal />
          </button>
        </div>
      </div>
      {Object.values(q).some(Boolean) && (
        <button className="link clear" onClick={() => go('partidas', {}, true)}>
          Limpar filtros · {gs.length}
        </button>
      )}
      <Rows games={gs} plies={plies} />
      {open && (
        <Modal title="Filtrar partidas" close={() => toggle(false)}>
          <div className="tools wrap">
            {select('color', 'Cor', [
              ['white', 'Brancas'],
              ['black', 'Pretas'],
            ])}
            {select('sort', 'Recentes', [
              ['old', 'Antigas'],
              ['rating', 'Maior rating'],
            ])}
            {select('analysis', 'Análise', [
              ['local', 'Stockfish'],
              ['acc', 'Com precisão'],
              ['none', 'Sem precisão'],
            ])}
            {select('kind', 'Tipo', [
              ['bots', 'Bots'],
              ['casual', 'Casuais'],
              ['rated', 'Ranqueadas'],
            ])}
          </div>
          {[
            ['seq', 'Sequência ou FEN'],
            ['termination', 'Término'],
            ['from', 'De', 'date'],
            ['to', 'Até', 'date'],
            ['min', 'Rating mínimo', 'number'],
            ['max', 'Rating máximo', 'number'],
            ['duration', 'Duração máxima (min)', 'number'],
          ].map(([k, l, t]) => (
            <label key={k}>
              {l}
              <input type={t} value={q[k] || ''} onChange={(e) => set({ [k]: e.target.value })} />
            </label>
          ))}
          <label className="check">
            <input
              type="checkbox"
              checked={!!q.star}
              onChange={() => set({ star: q.star ? '' : '1' })}
            />{' '}
            Somente favoritas
          </label>
          <button className="primary" onClick={() => toggle(false)}>
            Ver partidas ({gs.length})
          </button>
        </Modal>
      )}
    </>
  )
}
