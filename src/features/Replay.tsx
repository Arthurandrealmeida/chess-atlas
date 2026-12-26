import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Copy,
  Download,
} from 'lucide-react'
import { Header, useApp, Empty } from '../app'
import { Board } from '../components/Board'
import { Chart } from '../components/Chart'
import { Star } from './Games'
import { Editor } from './Library'
import { key, dateText, percent, timeText, own } from '../types'
import { line } from '../core/chess'
import { scoreText } from '../core/engine'
import { loss } from '../core/stats'
import { download, exportPgn } from '../services/export'
export default function Replay() {
  const { games, params: q, set, back, go, notes, dialog, p, engine } = useApp()
  const g = games.find((x) => x.id === q.id)
  const max = (g?.steps.length || 1) - 1,
    i = Math.max(0, Math.min(max, Math.trunc(Number(q.ply)) || 0))
  const [flip, rotate] = useState(false),
    [branch, vary] = useState<string[]>([]),
    [edit, open] = useState<number>(),
    [copied, copy] = useState(false)
  const jump = (n: number) => {
    vary([])
    set({ ply: String(Math.max(0, Math.min(max, n))) })
  }
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)
      )
        return
      const v = ({ ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: max } as Record<string, number>)[
        e.key
      ]
      if (v != null) {
        e.preventDefault()
        jump(v)
      }
    }
    window.addEventListener('keydown', keys)
    document.querySelector('.moves .active')?.scrollIntoView({ block: 'nearest' })
    return () => window.removeEventListener('keydown', keys)
  }, [i])
  if (!g)
    return (
      <Empty>
        Partida ausente neste perfil. <button onClick={() => go('partidas', {})}>Abrir histórico</button>
      </Empty>
    )
  const s = g.steps[i],
    analysis = g.analysis?.points[i],
    alt = line(s.fen, branch)
  const side = flip ? (g.side === 'white' ? 'black' : 'white') : g.side
  const train =
    own(g, i) &&
    i < max &&
    ((s.mates && !s.mates.includes(g.steps[i + 1].uci)) ||
      (loss(g, i) >= 200 && g.analysis?.verified?.[i]))
  const player = (white: boolean) => {
    const mine = (g.side === 'white') === white
    const clock = g.steps.slice(1, i + 1).findLast((_, j) => own(g, j) === mine)?.clock
    return (
      <div className="row player">
        <span>
          {white ? g.white : g.black} · {(mine ? g.rating : g.other) ?? '—'}
        </span>
        <span>{timeText(clock)}</span>
      </div>
    )
  }
  return (
    <>
      <Header>
        <button className="link" onClick={() => back()}>
          <ArrowLeft /> Voltar
        </button>
      </Header>
      <section className="split replay">
        <div>
          {player(side === 'black')}
          <Board
            key={alt.fen}
            fen={alt.fen}
            side={side}
            last={branch.at(-1) ?? s.uci}
            move={(m) => vary([...branch, m])}
          />
          {player(side === 'white')}
          <div className="row controls">
            {[ChevronFirst, ChevronLeft, ChevronRight, ChevronLast, RotateCw].map((Icon, j) => (
              <button
                key={j}
                className="icon"
                aria-label={['Início', 'Anterior', 'Próximo', 'Fim', 'Girar'][j]}
                onClick={() => (j === 4 ? rotate(!flip) : jump([0, i - 1, i + 1, max][j]))}
              >
                <Icon />
              </button>
            ))}
          </div>
        </div>
        <div className="stack">
          <div className="row">
            <h2>{g.opening}</h2>
            <Star g={g} />
          </div>
          <p>
            {g.result} ·{' '}
            {(
              {
                resigned: 'Desistência',
                Resignation: 'Desistência',
                Checkmate: 'Xeque-mate',
                checkmated: 'Xeque-mate',
                timeout: 'Tempo esgotado',
                'Draw by agreement': 'Comum acordo',
                'Time forfeit': 'Tempo esgotado',
              } as Record<string, string>
            )[g.end] ||
              g.end ||
              'Término não informado'}{' '}
            · {dateText(g.date, true)} · {g.speed} {g.tc && '(' + g.tc + ' s)'}
          </p>
          <small>
            Precisão ({g.accuracySource}) · Brancas {percent(g.accuracy.white)} · Pretas{' '}
            {percent(g.accuracy.black)} {g.eco && '· ' + g.eco}
          </small>
          {(g.pgn.includes('(') || s.comment) && (
            <details>
              <summary>PGN e variantes originais</summary>
              <pre>{g.pgn}</pre>
            </details>
          )}
          <div className="moves">
            <button className={!i ? 'active' : ''} onClick={() => jump(0)}>
              Início
            </button>
            {g.steps.slice(1).map((step, n) => {
              const parts = g.steps[n].fen.split(' ')
              return (
                <button key={n} className={n + 1 === i ? 'active' : ''} onClick={() => jump(n + 1)}>
                  {parts[1] === 'w' ? parts[5] + '. ' : !n ? parts[5] + '… ' : ''}
                  {step.san}
                  {notes.some((t) => t.game === g.id && t.ply === n + 1 && t.text) && ' •'}
                </button>
              )
            })}
          </div>
          {branch.length > 0 && (
            <p>
              Variante · {alt.sans.join(' ')}{' '}
              <button className="link" onClick={() => vary([])}>
                Voltar à partida
              </button>
            </p>
          )}
          {(s.comment || s.eval) && (
            <p>
              PGN · {s.eval} {s.comment}
            </p>
          )}
          {notes
            .filter((n) => n.game === g.id && (n.ply === i || n.ply === -1))
            .map((n) => (
              <div key={n.id}>
                {n.text}{' '}
                {n.variation && (
                  <button
                    className="link"
                    onClick={() => vary(line(s.fen, n.variation!.split(' ')).ucis)}
                  >
                    {n.variation}
                  </button>
                )}
                {n.links?.map((id) => (
                  <button key={id} className="link" onClick={() => go('replay', { id })}>
                    ↗ {games.find((t) => t.id === id)?.opponent}
                  </button>
                ))}
              </div>
            ))}
          {g.attached?.length && (
            <details>
              <summary>Arquivos anexados ({g.attached.length})</summary>
              {g.attached.map((t, j) => (
                <button key={j} onClick={() => download('analise-' + (j + 1) + '.pgn', t)}>
                  Baixar PGN {j + 1}
                </button>
              ))}
            </details>
          )}
          {analysis && (
            <p>
              Stockfish · {scoreText(analysis)} · {line(s.fen, analysis.pv).sans.join(' ')}
            </p>
          )}
          <div className="tools wrap">
            <Star g={g} i={i} />
            <button className="link" onClick={() => open(i)}>
              Salvar posição ou nota
            </button>
            <button
              className="link"
              onClick={() =>
                go('universo', { node: key(s.fen), ref: g.id, ply: String(i), color: g.side })
              }
            >
              Universo
            </button>
            {train && (
              <button className="link" onClick={() => go('treinamento', { id: g.id, ply: String(i) })}>
                Treinar
              </button>
            )}
          </div>
          <div className="tools wrap small">
            <button className="outline" onClick={() => open(-1)}>
              Salvar partida
            </button>
            <button
              className="outline"
              onClick={() =>
                engine.status || g.analysis?.complete ? dialog('Análise local') : void engine.run([g])
              }
            >
              {engine.status ? 'Fila' : g.analysis?.complete ? 'Análise concluída' : 'Analisar'}
            </button>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(alt.fen)
                copy(true)
                setTimeout(() => copy(false), 1800)
              }}
            >
              <Copy /> {copied ? 'Copiado' : 'FEN'}
            </button>
            <button onClick={() => download('partida.pgn', exportPgn([g], notes))}>
              <Download /> PGN
            </button>
            {!p.demo && <button onClick={() => dialog('Anexar PGN')}>Anexar PGN</button>}
            {g.url && (
              <a href={g.url} target="_blank" rel="noreferrer">
                Abrir no Chess.com
              </a>
            )}
          </div>
        </div>
      </section>
      {g.analysis && (
        <>
          <small>{g.analysis.config} · Perspectiva das brancas. Mates fora da escala.</small>
          <Chart
            points={g.steps.map((x, j) => ({
              value: g.analysis!.points[j]?.cp,
              label: x.san,
              open: () => jump(j),
            }))}
            unit=" cp"
          />
        </>
      )}
      {edit != null && (
        <Editor
          g={g}
          ply={edit}
          variation={edit >= 0 ? alt.sans.join(' ') : ''}
          close={() => open(undefined)}
        />
      )}
    </>
  )
}
