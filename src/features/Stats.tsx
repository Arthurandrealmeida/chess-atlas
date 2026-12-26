import { Findings } from '../components/Findings'
import { Filter, Header, Tabs, useApp, Empty, Select } from '../app'
import { MetricDetail, Segments, usePeriod, formatMetric } from './Evolution'
import { count, fmt, percent, rate, average, own, type Game } from '../types'
import { centralPawns, metrics, wilson } from '../core/stats'
import { legal, position } from '../core/chess'
import { record } from '../core/graph'
const tabs = ['Evolução', 'Aberturas', 'Hábitos', 'Estilo', 'Fases']
const views = [
  [],
  ['Por abertura', 'Resposta inicial', 'Saída do catálogo', 'Vantagem perdida'],
  [
    'Dias da semana',
    'Horário local',
    'Após derrotas',
    'Duração',
    'Sessões',
    'Relógio',
    'Derrotas por tempo',
  ],
  [
    'Cheques por partida',
    'Troca de damas',
    'Peões no centro',
    'Atividade de peças',
    'Capturas',
    'Possíveis sacrifícios',
    'Opções no lance 11',
  ],
  ['Fases e recuperação'],
]
export default function Stats() {
  const { params: q, set, go, p, speed } = useApp()
  const tab = tabs[Number(q.tab)] ? Number(q.tab) : 0
  const id = metrics[Number(q.metric)] ? Number(q.metric) : 0
  return (
    <>
      <Header>
        <Filter />
      </Header>
      <Tabs
        names={tabs}
        value={tab}
        change={(n) => (n ? set({ tab: String(n), view: '' }) : go('evolucao', {}))}
      />
      {!tab ? <MetricDetail id={id} /> : <Groups key={speed} tab={tab} gap={p.gap ?? 60} />}
    </>
  )
}
function Groups({ tab, gap }: { tab: number; gap: number }) {
  const { full: now, calc } = usePeriod(),
    { params: q, set, go } = useApp()
  const view = views[tab].indexOf(q.view) > 0 ? views[tab].indexOf(q.view) : 0
  const hours = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
  const groups = new Map<string, Game[]>(),
    gs = [...now].reverse()
  function group(label: string, g: Game) {
    const bucket = groups.get(label) || []
    bucket.push(g)
    groups.set(label, bucket)
  }
  const sessionStart = new Map<string, string>()
  const streaks = new Map<string, { wins: number; losses: number; last: number; session: number }>()
  let streak = 0,
    best = 0,
    lost = 0,
    worst = 0,
    session = 0,
    last = 0
  for (const g of gs) {
    const stats = streaks.get(g.speed) ?? { wins: 0, losses: 0, last: 0, session: 0 }
    streak = stats.wins
    lost = stats.losses
    last = stats.last
    session = stats.session
    const s = g.steps,
      date = new Date(g.date),
      moves = tab !== 3 ? [] : s.filter((_, i) => i > 0 && own(g, i - 1))
    if (tab === 1) {
      if (view === 0) group(g.opening, g)
      if (view === 1 && s[2]) group(s[1].san + ' ' + s[2].san, g)
      if (view === 2 && g.exit)
        group(g.exit === s.length - 1 ? 'Terminou na linha' : 'Após ' + g.exit + ' meios-lances', g)
      if (view === 3 && calc([g], 15).n) group(g.opening, g)
    }
    if (tab === 2) {
      if (view === 0 && g.date) group(hours[date.getDay()], g)
      if (view === 1 && g.timed) group(date.getHours() + 'h', g)
      if (view === 2 && g.date)
        group(lost >= 3 ? 'Após 3+ derrotas' : lost ? 'Após 1 ou 2 derrotas' : 'Demais jogos', g)
      if (view === 3 && g.duration != null)
        group(g.duration < 300 ? 'Até 5 min' : g.duration < 900 ? '5 a 15 min' : '15 min ou mais', g)
      if (view === 4 && g.speed !== 'Diárias' && g.timed) {
        if (!last || g.date - last > gap * 60000) {
          session++
          sessionStart.set(g.speed, date.toLocaleDateString('pt-BR'))
        }
        group(g.speed + ' · Sessão ' + session + ' · ' + sessionStart.get(g.speed), g)
        last = g.date
      }
      if (view === 6 && g.speed !== 'Diárias' && g.timeout != null) group(g.speed, g)
      if (view === 5) {
        const r = calc([g], 13)
        if (r.N) group(r.n ? 'Abaixo de 30 s' : 'Sem pressão registrada', g)
      }
    }
    if (tab === 3) {
      const center = s[20]?.fen
      const queens = s.findIndex((x) => !/[qQ]/.test(x.fen.split(' ')[0]))
      if (view === 0) group(moves.filter((x) => /[+#]/.test(x.san)).length + ' cheques', g)
      if (view === 1) group(queens > 0 ? 'Sem damas em algum momento' : 'Sem troca observada', g)
      if (view === 2 && center) {
        const n = centralPawns(center)
        group(n === 1 ? '1 peão no centro' : n + ' peões no centro', g)
      }
      if (view === 6) {
        const i = g.side === 'white' ? 20 : 21
        if (s[i + 1] && own(g, i)) {
          const n = legal(position(s[i].fen)).length
          group(
            n < 20
              ? 'Até 19 lances legais'
              : n < 35
                ? '20 a 34 lances legais'
                : '35 ou mais lances legais',
            g,
          )
        }
      }
      if (view === 3)
        group(
          new Set(moves.filter((x) => /^[RNBQK]/.test(x.san)).map((x) => x.uci.slice(2, 4))).size +
            ' destinos distintos de peças',
          g,
        )
      if (view === 4) group(moves.filter((x) => x.san.includes('x')).length + ' capturas', g)
      if (view === 5 && calc([g], 12).N) group(g.opening, g)
    }
    streak = g.date && g.result === 'Vitória' ? streak + 1 : 0
    lost = g.date && g.result === 'Derrota' ? lost + 1 : 0
    streaks.set(g.speed, { wins: streak, losses: lost, session, last })
    best = Math.max(best, streak)
    worst = Math.max(worst, lost)
  }
  const [win, d, l] = record(now),
    base = rate(win, gs.length) ?? 0,
    durations = gs.flatMap((g) => (g.duration == null ? [] : [g.duration]))
  const ranked = [...groups]
    .map(([k, arr]) => {
      const w = tab === 2 && view === 6 ? arr.filter((g) => g.timeout).length : record(arr)[0]
      return { k, arr, v: rate(w, arr.length)!, w, ci: wilson(w, arr.length) }
    })
    .sort((a, b) => b.arr.length - a.arr.length)
  const weak = ranked
    .filter((x) => x.arr.length >= 10 && x.v < base && x.k !== 'Sem classificação')
    .sort((a, b) => (base - b.v) * b.arr.length - (base - a.v) * a.arr.length)[0]
  return (
    <section className="detail stack">
      <div className="row wrap">
        <h1>{tabs[tab]}</h1>
        {tab !== 4 && (
          <Select
            label="Agrupar por"
            value={views[tab][view]}
            items={views[tab]}
            onChange={(view) => set({ view })}
          />
        )}
      </div>
      <p>
        {count(gs.length)} · {win} vitórias · {d} empates · {l} derrotas ·{' '}
        {percent(rate(win, gs.length))} de vitórias
      </p>
      <Segments />
      {tab === 2 && (
        <p>
          Maior sequência de vitórias {best} · Derrotas {worst} · Recordes ·{' '}
          {[...streaks.keys()]
            .map(
              (k) =>
                k +
                ' ' +
                (gs.reduce((high, g) => (g.speed === k ? Math.max(high, g.rating || 0) : high), 0) ||
                  '—'),
            )
            .join(' · ')}
          {durations.length > 0 &&
            ' · ' +
              fmt(durations.reduce((a, b) => a + b, 0) / 60) +
              ' min · média de ' +
              fmt(average(durations)! / 60) +
              ' min em ' +
              count(durations.length)}
          {view === 4 && ' · Sessões separadas por ' + gap + ' min'}
        </p>
      )}
      {tab === 1 && view === 0 && <Findings games={now} />}
      {tab === 4 ? (
        <div className="list">
          {[18, 19, 20, 21, 22, 7, 15, 16, 3, 9, 6, 12, 14].map((id) => {
            const r = calc(now, id)
            return (
              <button key={id} onClick={() => set({ metric: String(id), tab: '' })}>
                {metrics[id][0]}
                <span>
                  {formatMetric(r.value, id)} · {r.n}/{r.N} →
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <>
          {weak && tab === 1 && view === 0 && (
            <p>
              Vale revisar {weak.k} · {percent(weak.v)} de vitórias contra {percent(base)} no conjunto. A
              diferença não demonstra que a abertura causou a queda.
            </p>
          )}
          <small>
            {tab === 2 && view === 6
              ? 'Derrotas por tempo entre partidas com término identificado, sem diárias'
              : 'Taxa de vitória'}{' '}
            · intervalo de 95% por partida. Abra uma linha para ver os exemplos.{' '}
            {tab === 3
              ? view === 2
                ? 'Peões nas casas d4, e4, d5 e e5 ao final do lance 10.'
                : view === 6
                  ? 'Quantidade de escolhas legais na sua vez, no lance 11. Mais opções não implicam maior dificuldade.'
                  : 'Medidas observáveis de estilo, sem inferir intenção.'
              : ''}
          </small>
          {!ranked.length && <Empty>Faltam observações com os dados necessários neste recorte.</Empty>}
          <div className="bars">
            {ranked.map(({ k, arr, w, v, ci }) => (
              <button
                key={k}
                disabled={tab === 2 && view === 6 && !w}
                onClick={() =>
                  go('partidas', {
                    ids: arr
                      .filter((g) => tab !== 2 || view !== 6 || g.timeout)
                      .map((g) => g.id)
                      .join(','),
                    label: (tab === 2 && view === 6 ? 'Derrotas por tempo · ' : '') + k,
                  })
                }
              >
                <span>
                  {k}
                  <small>
                    {w}/{arr.length} · {ci.map(percent).join(' a ')}{' '}
                    {arr.length < 20 ? '· Poucos casos' : ''}
                  </small>
                </span>
                <span className="track">
                  <i style={{ width: v + '%' }} />
                </span>
                <strong>{percent(v)}</strong>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
