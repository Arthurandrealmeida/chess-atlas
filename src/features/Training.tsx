import { useState, useEffect, useRef } from 'react'
import { Lightbulb, ArrowRight } from 'lucide-react'
import { Header, Empty, useApp } from '../app'
import { questions, schedule } from '../core/train'
import { line } from '../core/chess'
import { Engine, equivalent, config } from '../core/engine'
import { sides, dateText, key } from '../types'
import { Board } from '../components/Board'
import { db } from '../services/db'
import { Star } from './Games'
function Exercise({
  task,
  index,
  total,
  next,
}: {
  task: ReturnType<typeof questions>[number]
  index: number
  total: number
  next: () => void
}) {
  const { go, p, attempts } = useApp()
  const { g, i, solutions, pv, id, theme } = task,
    fen = g.steps[i].fen
  const old = attempts.find((a) => a.id === id)
  const [hints, hint] = useState(0),
    [message, say] = useState(''),
    [played, finish] = useState<string[]>([]),
    [busy, wait] = useState(false)
  const began = useRef(Date.now()),
    missed = useRef(old?.solved === false),
    worker = useRef<Engine | null>(null)
  useEffect(() => () => worker.current?.stop(), [])
  const done = played.length > 0
  const show = line(fen, played)
  async function answer(m: string, reveal = false) {
    let correct = solutions.includes(m) && !reveal
    let variation = pv
    if (!correct && !reveal && theme !== 'Mate em um') {
      const engine = (worker.current = new Engine())
      wait(true)
      try {
        await engine.start()
        const level = Math.max(
            0,
            [0, 1, 2].find((n) => config(n) === g.analysis?.config) ?? p.plan ?? 0,
          ),
          before = g.analysis!.verified![i],
          after = await engine.search(g, i, level, m, true)
        correct = equivalent(before, after, g.side)
        if (correct) variation = [m, ...after.pv]
      } catch {
        say('Não foi possível confirmar a alternativa. Tente de novo.')
        return
      } finally {
        engine.stop()
        wait(false)
      }
    }
    const solved = correct || reveal
    if (solved) {
      finish([m, ...(m === variation[0] ? variation.slice(1, 2) : [])])
      say(correct ? 'Boa solução!' : 'Solução revelada')
    } else {
      missed.current = true
      say('Tente outro lance.')
    }
    await db.attempts.put({
      id,
      profile: g.profile,
      game: g.id,
      ply: i,
      tries: (old?.tries || 0) + 1,
      right: (old?.right || 0) + Number(correct),
      hints: (old?.hints || 0) + hints,
      last: m,
      solved,
      events: [
        ...(old?.events ?? []),
        { date: Date.now(), move: m, correct, hint: hints, ms: Date.now() - began.current },
      ],
      ms: (old?.ms || 0) + Date.now() - began.current,
      ...schedule(old?.stage || 0, correct && !missed.current && !hints),
    })
    began.current = Date.now()
  }
  return (
    <section className="split training">
      <Board
        key={show.fen}
        fen={show.fen}
        side={g.side}
        move={done || busy ? undefined : (m) => void answer(m)}
        hint={hints && !done ? pv[0].slice(0, 2) : ''}
        last={played.at(-1)}
      />
      <div>
        <div className="up">
          Posição {index + 1} de {total}
        </div>
        <progress value={index + 1} max={total} />
        <h1>{done ? message : sides[g.side] + ' jogam'}</h1>
        <h3>
          {done
            ? theme + ' · ' + show.sans.join(' ')
            : busy
              ? 'Conferindo alternativa…'
              : message || 'Encontre o melhor lance.'}
        </h3>
        <p>
          Da sua partida contra {g.opponent} · {dateText(g.date)}
        </p>
        {done ? (
          <div className="stack">
            <p>
              Você jogou {g.steps[i + 1].san}. {task.difficulty} ·{' '}
              {theme === 'Mate em um'
                ? 'A solução encerra a partida em mate.'
                : 'Linha do Stockfish · ' + line(fen, pv).sans.join(' ')}
            </p>
            <div className="tools">
              <button className="link" onClick={next}>
                {index === total - 1 ? 'Concluir' : 'Próxima'} <ArrowRight />
              </button>
              <button onClick={() => go('replay', { id: g.id, ply: String(i) })}>Abrir partida</button>
              <Star g={g} i={i} />
            </div>
          </div>
        ) : (
          <>
            {hints > 0 && (
              <p>
                {hints === 1
                  ? 'Comece pela peça destacada.'
                  : theme + ' · Busque a casa ' + pv[0].slice(2, 4)}
              </p>
            )}
            <div className="tools">
              <button
                className="outline"
                disabled={busy}
                onClick={() => (hints < 2 ? hint(hints + 1) : void answer(pv[0], true))}
              >
                <Lightbulb />
                {hints === 2 ? 'Revelar solução' : 'Pedir dica'}
              </button>
              <button className="muted" onClick={next}>
                Pular
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
export default function Training() {
  const { games, attempts, p, params: q, notes, go, dialog } = useApp()
  const day = new Date().toDateString()
  const [session, update] = useState<string[] | null>(null)
  const [index, jump] = useState(0)
  const selected = q.collection
    ? new Set(notes.filter((note) => note.collections.includes(q.collection)).map((note) => note.game))
    : null
  const pool = selected ? games.filter((game) => selected.has(game.id)) : games
  const filtered = q.id ? pool.filter((g) => g.id === q.id) : pool
  const tasks = questions(filtered, attempts, true, q.id ? Number(q.ply) : undefined)
  const mistakes = new Set(
    attempts.filter((attempt) => attempt.tries > attempt.right).map((attempt) => attempt.id),
  )
  const ids =
    session ??
    (q.id
      ? tasks.filter((t) => t.i === +q.ply).map((t) => t.id)
      : q.review || q.collection
        ? tasks.filter((x) => !q.review || mistakes.has(x.id)).map((t) => t.id)
        : p.day === day && p.session
          ? p.session
          : questions(pool, attempts)
              .slice(0, p.size ?? 10)
              .map((t) => t.id))
  const byId = new Map(tasks.map((task) => [task.id, task]))
  const list = ids.map((id) => byId.get(id)).filter((task) => !!task)
  const current = list[index]
  useEffect(() => {
    if (session === null && games.length && (ids.length || p.day === day)) {
      update(ids)
      if (!q.id && !q.review && !q.collection && ids.length)
        void db.profiles.update(p.id, { session: ids, day })
    }
  }, [games.length, attempts.length, ids.length])
  function next() {
    if (!q.id && !q.review && !q.collection)
      void db.profiles.update(p.id, { session: ids.slice(index + 1), day })
    jump(index + 1)
  }
  return (
    <>
      <Header />
      {current ? (
        <Exercise
          key={key(current.g.steps[current.i].fen)}
          task={current}
          index={index}
          total={list.length}
          next={next}
        />
      ) : (
        <Empty>
          <h1>{index ? 'Sessão concluída' : 'Sem revisões pendentes'}</h1>
          <p>
            Acertos · {attempts.reduce((n, a) => n + a.right, 0)} de{' '}
            {attempts.reduce((n, a) => n + a.tries, 0)}.{' '}
            {attempts.length > 0
              ? 'Próxima revisão em ' + dateText(Math.min(...attempts.map((a) => a.due)), true)
              : 'As oportunidades aparecem após importar partidas ou concluir análises.'}
          </p>
          <div className="tools wrap">
            <button className="link" onClick={() => dialog('Análise local')}>
              Analisar partidas
            </button>
            {attempts.some((a) => a.tries > a.right) && (
              <button onClick={() => go('treinamento', { review: '1' })}>Rever erros</button>
            )}
            <button onClick={() => go('partidas', {})}>Minhas partidas</button>
          </div>
        </Empty>
      )}
    </>
  )
}
