import { useState } from 'react'
import { ArrowUpRight, Search, ArrowLeft } from 'lucide-react'
import { Spinner } from '../components/Loading'
import { useGames } from '../services/gameFeed'
import { Header, Empty, Select, useApp } from '../app'
import { Avatar } from '../components/Avatar'
import { Board } from '../components/Board'
import { key, fold, speeds, rate, percent, type Game } from '../types'
import { periods } from '../core/stats'
import { locate, unique, record } from '../core/graph'
const colors = ['#8bf2c4', '#9baeff', '#82c9fa', '#cea0f5', '#ffd099']
const labels: Record<string, string> = {
  c5: 'Siciliana',
  e5: 'Jogo aberto',
  e6: 'Francesa',
  c6: 'Caro-Kann',
  d5: 'Escandinava',
  d6: 'Pirc',
}
export default function Rivals() {
  const { params: q, set, p, profiles, games } = useApp()
  const [draft, type] = useState<string>()
  const term = draft ?? q.name ?? ''
  const name = q.name && q.name === term.trim() ? q.name : ''
  const submit = () => {
    const username = term.trim()
    if (!username) return
    type(undefined)
    const matches = games.filter((g) => fold(g.opponent) === fold(username))
    const whites = matches.filter((g) => g.side === 'white')
    const saved = profiles.some((x) => x.id !== p.id && !x.demo && fold(x.name) === fold(username))
    const black = saved || !!whites.length || !matches.length
    set({
      name: username,
      moves:
        black && (saved || !matches.length || whites.some((g) => g.steps[1]?.san === 'e4')) ? 'e4' : '',
      color: black ? 'black' : 'white',
      period: '',
      speed: '',
    })
  }
  return (
    <>
      <Header />
      <section className={'rivals' + (!name ? ' prompt' : '')}>
        {!name && (
          <>
            <h1>Pesquisar adversário</h1>
            <p>Digite o nome de usuário para consultar o repertório e os confrontos.</p>
          </>
        )}
        <form
          className="rivalSearch"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          {name && (
            <Avatar
              name={name}
              lookup={!p.demo}
              url={
                !p.demo
                  ? profiles.find((x) => !x.demo && fold(x.name) === fold(name))?.avatar
                  : undefined
              }
            />
          )}
          <input
            aria-label="Nome do adversário"
            maxLength={60}
            placeholder="Nome de usuário"
            required
            autoComplete="off"
            value={term}
            onChange={(e) => {
              type(e.target.value)
              if (q.name) set({ name: '' })
            }}
          />
          <button aria-label="Buscar adversário" disabled={!term.trim()}>
            <Search />
          </button>
        </form>
        {name ? (
          <Report key={name} name={name} />
        ) : (
          <small>
            {p.demo
              ? 'Consulta no histórico de demonstração.'
              : 'A busca usa as partidas locais e consulta a foto pública no Chess.com.'}
          </small>
        )}
      </section>
    </>
  )
}
function Report({ name }: { name: string }) {
  const { games, go, params: q, set, profiles, p, dialog } = useApp()
  const other = profiles.find((x) => !p.demo && !x.demo && x.id !== p.id && fold(x.name) === fold(name))
  const { games: remote, loading } = useGames(other?.id ?? '')
  const color = q.color || 'black',
    moves = q.moves ?? (color === 'black' ? 'e4' : '')
  const path = moves.split(' ').filter(Boolean)
  const matches = other ? [...(remote ?? [])] : games.filter((g) => fold(g.opponent) === fold(name))
  if (!matches.length)
    return (
      <div className="stack">
        <h1>{name}</h1>
        <p>
          {other ? (
            remote ? (
              'O perfil importado ainda não tem partidas.'
            ) : (
              <>
                <Spinner /> Carregando histórico… {loading}
              </>
            )
          ) : (
            'Nenhuma partida encontrada no histórico local.'
          )}
        </p>
        {!p.demo && (!other || !!remote) && (
          <button className="link" onClick={() => dialog('Importar adversário')}>
            Importar perfil adversário
          </button>
        )}
      </div>
    )
  const scope = matches
    .filter((g) => (g.side === color) === !!other && (!q.speed || q.speed === g.speed))
    .sort((a, b) => b.date - a.date)
  const filtered = (q.period ? periods(scope, q.period).now : scope).filter((g) =>
    path.every((m, i) => m === g.steps[i + 1]?.san),
  )
  const gs = filtered.filter((g) => g.steps.length > path.length + 1).slice(0, 100)
  const grouped = new Map<string, Game[]>()
  for (const g of gs) {
    const m = g.steps[path.length + 1].san
    grouped.set(m, [...(grouped.get(m) || []), g])
  }
  const step = (gs[0] ?? filtered.find((g) => g.steps.length === path.length + 1))?.steps[path.length],
    ours = step ? unique(locate(games, key(step.fen)).map((h) => h.g)) : []
  const turn = step?.fen.split(' ')[1] === color[0]
  const explore = (list: Game[]) =>
    other && step
      ? go('partidas', { fromRival: '1', node: key(step.fen), label: 'Posição em comum' })
      : go('partidas', {
          fromRival: '1',
          node: step ? key(step.fen) : '',
          ids: list.map((g) => g.id).join(','),
          label: 'Contra ' + name,
        })
  return (
    <>
      <h1>
        {turn ? 'Como ' + name + ' responde' : 'Continuações'}
        {moves ? (turn ? ' a ' : ' após ') + (moves === 'e4' ? '1. e4' : moves) : ''}?
      </h1>
      <p>
        Últimas {gs.length} partidas · {name} de {color === 'black' ? 'pretas' : 'brancas'} ·{' '}
        {other ? 'perfil importado' : 'seus confrontos'}
      </p>
      {gs.length ? (
        <div className="bars">
          {[...grouped]
            .sort((a, b) => b[1].length - a[1].length)
            .map(([m, arr], i) => {
              const [w, d, l] = record(arr),
                wins = other ? w : l
              const summary = wins + 'V · ' + d + 'E · ' + (other ? l : w) + 'D'
              return (
                <button key={m} onClick={() => set({ moves: [...path, m].join(' ') })} title={summary}>
                  <span>
                    <strong>{m}</strong>
                    {moves === 'e4' ? labels[m] : arr[0].steps[path.length + 1]?.book}
                    <small>
                      {summary} · {arr.length}/{gs.length}
                    </small>
                  </span>
                  <span className="track">
                    <i style={{ width: rate(arr.length, gs.length) + '%', background: colors[i % 5] }} />
                  </span>
                  <strong>{percent(rate(arr.length, gs.length))}</strong>
                </button>
              )
            })}
        </div>
      ) : (
        <Empty>
          Sem continuações nesse histórico. Volte um lance, ajuste os filtros ou importe um perfil.
        </Empty>
      )}
      <div className="tools wrap">
        {path.length > 0 && (
          <button onClick={() => set({ moves: path.slice(0, -1).join(' ') })}>
            <ArrowLeft /> Voltar um lance
          </button>
        )}
        {!!(other ? ours : filtered).length && (
          <button className="link" onClick={() => explore(gs.length ? gs : filtered)}>
            Explorar partidas <ArrowUpRight />
          </button>
        )}
        {step && !!ours.length && (
          <button className="link" onClick={() => go('universo', { node: key(step.fen), color: '' })}>
            Universo · {ours.length}
          </button>
        )}
      </div>
      <div className="tools wrap">
        <Select
          label="Cor do adversário"
          value={color}
          items={[
            ['black', 'Pretas'],
            ['white', 'Brancas'],
          ]}
          onChange={(color) => set({ color, moves: color === 'white' ? '' : 'e4' })}
        />
        <Select
          label="Ritmo"
          value={q.speed || ''}
          items={[['', 'Todos os ritmos'], ...speeds]}
          onChange={(speed) => set({ speed })}
        />
        <Select
          label="Período"
          value={q.period || ''}
          items={[
            ['', 'Todo o histórico'],
            ['30', '30 dias'],
            ['90', '90 dias'],
          ]}
          onChange={(period) => set({ period })}
        />
      </div>
      <small>
        Resultados na perspectiva de {name}. {gs.length < 20 ? 'Amostra pequena. ' : ''}Selecione um
        lance para avançar.{' '}
      </small>
      {!p.demo && (
        <button className="link" onClick={() => dialog('Importar adversário')}>
          Importar perfil adversário
        </button>
      )}
      {other && step && !!ours.length && (
        <Comparison name={name} ours={ours} theirs={gs} index={path.length} node={key(step.fen)} />
      )}
      {other && !!gs.length && (
        <details>
          <summary>Exemplos do perfil importado</summary>
          {gs.slice(0, 10).map((g) => (
            <p key={g.id}>
              {g.white} × {g.black} · {g.result} · {g.steps.map((s) => s.san).join(' ')}
            </p>
          ))}
        </details>
      )}
      {step && moves !== 'e4' && <Board fen={step.fen} side={color === 'white' ? 'black' : 'white'} />}
    </>
  )
}
function Comparison({
  name,
  ours,
  theirs,
  index,
  node,
}: {
  name: string
  ours: Game[]
  theirs: Game[]
  index: number
  node: string
}) {
  const side = theirs[0]?.steps[index]?.fen.split(' ')[1]
  if (!side) return null
  const first = new Map<string, string>()
  for (const { g, i } of locate(ours, node)) {
    if (!first.has(g.id) && g.side[0] === side && g.steps[i + 1]) first.set(g.id, g.steps[i + 1].san)
  }
  const a = [...first.values()],
    b = theirs
      .filter((g) => g.side[0] === side)
      .map((g) => g.steps[index + 1]?.san)
      .filter(Boolean)
  if (!a.length || !b.length) return null
  const ratio = (xs: string[], m: string) => percent(rate(xs.filter((x) => x === m).length, xs.length))
  return (
    <section className="shared">
      <h2>Na mesma posição</h2>
      <small>Primeira resposta por partida com a mesma cor.</small>
      <table>
        <thead>
          <tr>
            <th>Lance</th>
            <th>Você ({a.length})</th>
            <th>
              {name} ({b.length})
            </th>
          </tr>
        </thead>
        <tbody>
          {[...new Set([...b, ...a])].map((m) => (
            <tr key={m}>
              <td>{m}</td>
              <td>{ratio(a, m)}</td>
              <td>{ratio(b, m)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
