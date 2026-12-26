import { useState, useEffect } from 'react'
import type { Finding } from '../core/weak'
import { useApp } from '../app'
import { percent, rate, type Game } from '../types'
export function Findings({ games }: { games: Game[] }) {
  const { go } = useApp()
  const [items, load] = useState<Finding[]>()
  useEffect(() => {
    const worker = new Worker(new URL('../workers/insights.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => load(e.data)
    worker.postMessage(games)
    return () => worker.terminate()
  }, [games])
  return (
    <div className="stack findings">
      <h2>Quais posições merecem revisão?</h2>
      <small>
        Comparação com seu resultado da mesma cor e ritmo neste recorte. Um resultado baixo sozinho não
        comprova erro no lance.
      </small>
      {!items ? (
        <p>Procurando recorrências…</p>
      ) : !items.length ? (
        <p>Ainda não há casos recorrentes suficientes.</p>
      ) : (
        items.map((x) => (
          <article className="stack" key={x.name + x.position + x.move}>
            <div className="row wrap">
              <strong>
                {x.name} · {x.move} de {x.side === 'white' ? 'brancas' : 'pretas'}
              </strong>
              <span>
                {x.wins}/{x.games.length} vitórias · {percent(rate(x.wins, x.games.length))}
              </span>
            </div>
            <small>
              Base {percent(x.base)} · Intervalo de 95% de {x.ci.map(percent).join(' a ')}{' '}
              {x.games.length < 20 ? '· Amostra pequena' : ''}{' '}
              {x.errors ? '· ' + x.errors + ' erros graves' : ''}{' '}
              {x.missed ? '· ' + x.missed + ' mates perdidos' : ''}
            </small>
            <div className="tools wrap">
              <button
                className="link"
                onClick={() =>
                  go('partidas', {
                    node: x.position,
                    ids: x.games.join(','),
                    label: x.name + ' · ' + x.move,
                  })
                }
              >
                Ver casos
              </button>
              <button
                onClick={() => go('universo', { node: x.position, ref: x.games[0], color: x.side })}
              >
                Ver alternativas
              </button>
              {x.training && (
                <button className="link" onClick={() => go('treinamento', x.training)}>
                  Treinar
                </button>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  )
}
