import { useMemo } from 'react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { Filter, Header, Tabs, useApp, Empty, Select } from '../app'
import { Chart } from '../components/Chart'
import { fmt, dateText, count, percent, sides, average, type Game } from '../types'
import { comparisonBatch, delta, measure, metrics, needsEngine, perGame, periods } from '../core/stats'
import { config } from '../core/engine'
export function usePeriod() {
  const { games, speed, period, p, params } = useApp()
  const filtered = useMemo(
    () =>
      games.filter(
        (g) =>
          (speed === 'Todos os ritmos' || g.speed === speed) &&
          (!params.side || g.side === params.side) &&
          (!params.strength ||
            (g.rating &&
              g.other &&
              (params.strength === 'equal'
                ? Math.abs(g.other - g.rating) <= 100
                : params.strength === 'strong'
                  ? g.other - g.rating > 100
                  : g.rating - g.other > 100))) &&
          (!params.group
            ? g.rated !== false && !g.bot
            : params.group === 'bot'
              ? g.bot
              : !g.bot && g.rated === false),
      ),
    [games, speed, params.side, params.strength, params.group],
  )
  const ranges = useMemo(() => periods(filtered, period), [filtered, period])
  const full = period === 'all' ? filtered : ranges.now
  return {
    ...ranges,
    full,
    calc: (gs: Game[], id: number) => measure(gs, id, p.threshold, config(p.plan)),
  }
}
export function Segments() {
  const { set, params: q } = useApp()
  return (
    <div className="tools wrap">
      <Select
        label="Cor"
        items={[
          ['', 'Ambas as cores'],
          ['white', 'Brancas'],
          ['black', 'Pretas'],
        ]}
        value={q.side || ''}
        onChange={(side) => set({ side })}
      />
      <Select
        label="Oposição"
        items={[
          ['', 'Toda oposição'],
          ['weak', 'Mais fraca (−100)'],
          ['equal', 'Similar (±100)'],
          ['strong', 'Mais forte (+100)'],
        ]}
        value={q.strength || ''}
        onChange={(strength) => set({ strength })}
      />
      <Select
        label="Grupo"
        value={q.group || ''}
        items={[
          ['', 'Sem bots e casuais'],
          ['casual', 'Casuais'],
          ['bot', 'Bots'],
        ]}
        onChange={(group) => set({ group })}
      />
    </div>
  )
}
function AllRatings({ games }: { games: Game[] }) {
  const { go, filters, period } = useApp()
  const pools = useMemo(
    () =>
      [...new Set(games.map((g) => g.speed))]
        .map((speed) => {
          const gs = games
            .filter((g) => g.speed === speed && g.rating && g.rated !== false && !g.bot)
            .reverse()
          const points = gs.map((g) => ({
            value: g.rating,
            label: dateText(g.date),
            tip: dateText(g.date, true) + ' · ' + g.opponent,
            open: () => go('replay', { id: g.id }),
          }))
          return { speed, gs, points }
        })
        .filter((x) => x.gs.length),
    [games],
  )
  if (!pools.length) return <Empty>Sem ratings nas partidas deste período.</Empty>
  return (
    <section className="skills ratings">
      <h1>Rating por ritmo</h1>
      <p>
        Último registro e variação de cada modalidade.{' '}
        {period === 'all' && 'Todo o histórico importado.'}
      </p>
      {pools.map(({ speed, gs, points }) => {
        const last = gs.at(-1)!.rating!,
          d = last - gs[0].rating!
        return (
          <div className="pool" key={speed}>
            <button className="row" onClick={() => filters(speed, period)}>
              <span>
                {speed}
                <small>{count(gs.length)}</small>
              </span>
              <strong>
                {fmt(last)}{' '}
                <span className={d < 0 ? 'down' : d > 0 ? 'up' : ''}>
                  {d > 0 ? '+' : ''}
                  {d} pts
                </span>{' '}
                <ChevronRight />
              </strong>
            </button>
            <Chart area points={points} />
          </div>
        )
      })}
    </section>
  )
}
function Rating() {
  const { full: now } = usePeriod(),
    { go, params, set, speed, p } = useApp()
  if (speed === 'Todos os ritmos') return <AllRatings games={now} />
  const all = now.filter((g) => g.rated !== false && g.rating && !g.bot).reverse()
  const [a, b] = (params.range || '').split('-').map(Number)
  const gs = params.range && a < all.length ? all.slice(a, b + 1) : all
  if (!gs.length)
    return (
      <Empty>
        Sem ratings registrados neste período. Selecione outro intervalo ou importe partidas com rating.
      </Empty>
    )
  const last = gs.at(-1)!.rating!,
    first = gs[0].rating!,
    change = last - first
  const current = p.ratings?.[speed]
  const series =
    params.axis || gs.some((g) => !g.date)
      ? gs
      : [...new Map(gs.map((g) => [new Date(g.date).toDateString(), g])).values()]
  return (
    <section className="rating">
      <p>{current ? 'Rating atual · Chess.com' : 'Último rating registrado'}</p>
      <div className="number">
        {fmt(current ?? last)}
        <strong className={change < 0 ? 'down' : 'up'}>
          {change < 0 ? '↓' : change ? '↑' : ''} {fmt(Math.abs(change))} pontos
        </strong>
      </div>
      <p>
        Você passou de {fmt(first)} para {fmt(last)} em {count(gs.length)}.
      </p>
      <Chart
        area
        points={series.map((g, i) => ({
          value: g.rating,
          label: params.axis ? '#' + (i + 1) : dateText(g.date),
          tip: dateText(g.date) + ' · ' + g.opponent,
          open: () => go('replay', { id: g.id }),
        }))}
        choose={(x, y) => set({ range: all.indexOf(series[x]) + '-' + all.indexOf(series[y]) })}
      />
      <div className="row wrap">
        <button className="link" onClick={() => set({ tab: '' })}>
          Ver evolução por habilidade <ArrowRight />
        </button>
        {params.range && <button onClick={() => set({ range: '' })}>Restaurar intervalo</button>}
        <button className="muted" onClick={() => set({ axis: params.axis ? '' : '1' })}>
          {params.axis ? 'Por data' : 'Por partida'}
        </button>
      </div>
      <small>
        {params.axis ? 'Um ponto por partida.' : 'Último registro de cada dia com data.'} Rating do
        cabeçalho. Não presume atualização após o resultado. {gs.filter((g) => g.rated).length}{' '}
        ranqueadas confirmadas. {current && 'Variação entre os registros do período.'}
      </small>
    </section>
  )
}
export const formatMetric = (v: number | undefined, id: number) =>
  v == null
    ? '—'
    : perGame.includes(id)
      ? v > 0 && v < 0.005
        ? '<0,01'
        : fmt(v, 2)
      : v > 0 && v < 0.05
        ? '<0,1%'
        : percent(v)
export default function Evolution() {
  const { params: q, set, go, dialog, games, period, p, speed, filters } = useApp(),
    { before, now, label, calc, full } = usePeriod()
  const rating = q.tab === 'rating',
    more = !!q.more
  const rows = useMemo(
    () =>
      rating
        ? []
        : metrics.slice(0, more ? metrics.length : 5).map(([name], id) => {
            const a = calc(before, id),
              b = calc(now, id)
            const missed = id === 3 ? b.cases.find((c) => !c.yes) : undefined
            return {
              id,
              name,
              a: { ...a, cases: undefined },
              b: { ...b, cases: undefined },
              d: delta(a.value, b.value, id),
              missed,
            }
          }),
    [before, now, more, rating, p.threshold, p.plan],
  )
  const missed = rows[3]?.missed
  return (
    <>
      <Header>
        <Filter />
      </Header>
      <Tabs
        names={['Rating', 'Habilidades']}
        value={rating ? 0 : 1}
        change={(v) => set({ tab: v ? '' : 'rating' })}
      />
      {rating ? (
        <Rating />
      ) : (
        <section className="skills">
          <h1>Onde você melhorou?</h1>
          <p>{label}</p>
          <div className="coverage-note">
            {period === 'all' && (
              <span>
                {p.joined ? 'Conta criada em ' + dateText(p.joined, true) + ' · ' : ''}Histórico
                importado
                {before.length + now.length
                  ? ' desde ' + dateText((before.at(-1) ?? now.at(-1))!.date, true)
                  : ''}
                .{' '}
                {full.length > before.length + now.length
                  ? count(full.length - before.length - now.length) + ' sem data fora da comparação. '
                  : ''}
              </span>
            )}
            <span>
              Antes · {count(before.length)}
              {before.length > 0 && before.length < 10 ? ' (amostra pequena)' : ''}
            </span>
            <span>Agora · {count(now.length)}</span>
            {period !== 'all' && before.length < 10 && (
              <button className="link" onClick={() => filters(speed, 'all')}>
                Comparar todo o histórico
              </button>
            )}
          </div>
          <div className="metrics" role="table" aria-label="Evolução por habilidade">
            <div className="metric labels" role="row">
              <span>Indicador</span>
              <span>Antes</span>
              <span>Agora</span>
              <span>Variação</span>
            </div>
            {rows.map(({ name, id, a, b, d }) => {
              return (
                <button
                  className="metric"
                  key={id}
                  title={a.n + '/' + a.N + ' → ' + b.n + '/' + b.N}
                  onClick={() => go('estatisticas', { ...q, metric: String(id), tab: '' })}
                >
                  <span>
                    {name}
                    {b.value == null && (
                      <small>
                        {needsEngine.includes(id) && !b.coverage
                          ? 'Requer análise local'
                          : !now.length
                            ? 'Sem partidas no período'
                            : 'Sem casos elegíveis'}
                      </small>
                    )}
                  </span>
                  <span className="muted">
                    {formatMetric(a.value, id)}
                    <small>
                      {a.N
                        ? fmt(a.n) + '/' + fmt(a.N)
                        : !before.length
                          ? 'Sem jogos'
                          : !a.coverage && needsEngine.includes(id)
                            ? 'Sem análise'
                            : 'Sem casos'}
                    </small>
                  </span>
                  <strong>
                    {formatMetric(b.value, id)}
                    {b.N > 0 && (
                      <small>
                        {fmt(b.n)}/{fmt(b.N)}
                      </small>
                    )}
                  </strong>
                  <span className={d.tone}>{d.text}</span>
                  <ChevronRight />
                </button>
              )
            })}
          </div>
          <div className="row wrap">
            {missed ? (
              <button
                className="link"
                onClick={() => go('treinamento', { id: missed.g.id, ply: String(missed.i) })}
              >
                Rever mates perdidos <ArrowRight />
              </button>
            ) : !now.length ? (
              <button className="link" onClick={() => go('partidas', {})}>
                Ver histórico completo <ArrowRight />
              </button>
            ) : (
              <button className="link" onClick={() => dialog('Análise local')}>
                Analisar partidas <ArrowRight />
              </button>
            )}
            <button className="muted" onClick={() => set({ more: more ? '' : '1' })}>
              {more ? 'Menos' : 'Mais'} indicadores
            </button>
          </div>
          <Comparison before={before} now={now} />
          {more && (
            <>
              <Segments />
              <button className="link" onClick={() => go('estatisticas', { ...q, tab: '1', view: '' })}>
                Revisar posições recorrentes <ArrowRight />
              </button>
            </>
          )}
          {!now.length && games.length > 0 && (
            <p>Para partidas antigas ou sem data, selecione as últimas 20, 50 ou 100 partidas.</p>
          )}
        </section>
      )}
    </>
  )
}
function Comparison({ before, now }: { before: Game[]; now: Game[] }) {
  const { engine, p } = useApp(),
    mode = config(p.plan)
  const sample = useMemo(() => comparisonBatch(before, now, mode), [before, now, mode])
  if (!before.length || !now.length || !sample.games.length) return null
  const coverage = (gs: Game[]) =>
    gs.filter((g) => g.analysis?.complete && g.analysis.config === mode).length + '/' + gs.length
  return (
    <div className="comparison">
      <strong>
        Stockfish · Antes {coverage(before)} · Agora {coverage(now)}
      </strong>
      <small>
        Os indicadores do motor usam partidas com análise completa no mesmo orçamento. O próximo lote
        inclui {sample.older} de Antes e {sample.newer} de Agora.
      </small>
      <button className="link" disabled={!!engine.status} onClick={() => void engine.run(sample.games)}>
        Analisar para comparar <ArrowRight />
      </button>
    </div>
  )
}
function Breakdown({
  gs,
  calc,
  id,
}: {
  gs: Game[]
  calc: ReturnType<typeof usePeriod>['calc']
  id: number
}) {
  const { go } = useApp()
  const groups: [string, Game[]][] = [
    ['Adversário mais fraco (mais de 100 pontos)', []],
    ['Rating próximo (±100)', []],
    ['Adversário mais forte (mais de 100 pontos)', []],
    ['Rating indisponível', []],
  ]
  for (const g of gs) {
    const k = !g.rating || !g.other ? 3 : g.other - g.rating > 100 ? 2 : g.rating - g.other > 100 ? 0 : 1
    groups[k][1].push(g)
  }
  return (
    <section className="list">
      <h2>Por força do adversário</h2>
      <small>Dois períodos juntos · diferença de rating no mesmo ritmo</small>
      {groups
        .filter(([, list]) => list.length)
        .map(([title, list]) => {
          const m = calc(list, id)
          return (
            <button
              key={title}
              disabled={!m.cases.length}
              onClick={() =>
                go('partidas', { ids: [...new Set(m.cases.map((x) => x.g.id))].join(','), label: title })
              }
            >
              <span>
                {title}
                <small>
                  {count(list.length)} · {m.N ? m.n + '/' + m.N : 'Sem casos'}{' '}
                  {m.distinct < 20 ? '· Amostra pequena' : ''}
                </small>
              </span>
              <strong>{formatMetric(m.value, id)}</strong>
            </button>
          )
        })}
    </section>
  )
}
export function MetricDetail({ id }: { id: number }) {
  const { go, params: q, set, dialog, p } = useApp(),
    { now, before, calc } = usePeriod()
  const a = calc(before, id),
    b = calc(now, id),
    d = delta(a.value, b.value, id)
  const all = [...now, ...before].reverse(),
    size = Math.max(1, Math.ceil(all.length / 8))
  const buckets = Array.from({ length: Math.ceil(all.length / size) }, (_, i) =>
    all.slice(i * size, (i + 1) * size),
  )
  const cases = (which: string, what = '') => go('partidas', { ...q, metric: String(id), which, what })
  return (
    <section className="detail">
      <h1>{metrics[id][0]}</h1>
      <div className="number">
        {formatMetric(b.value, id)}
        <strong className={d.tone}>{d.text}</strong>
      </div>
      <Chart
        unit={perGame.includes(id) ? '' : '%'}
        points={buckets.map((gs, i) => {
          const m = calc(gs, id)
          return {
            label: 'Grupo ' + (i + 1),
            tip: dateText(gs[0].date) + ' · ' + m.n + '/' + m.N,
            value: m.value,
            open: m.cases.length
              ? () => go('replay', { id: m.cases[0].g.id, ply: String(m.cases[0].i) })
              : undefined,
          }
        })}
      />
      <p>
        {metrics[id][1]}{' '}
        {[0, 7, 15].includes(id) && 'Limiar de ' + fmt((p.threshold ?? 200) / 100) + ' peões.'}
      </p>
      <small>
        Grupos cronológicos de até {count(size)} nos dois períodos. Variação observada. Mudanças de cor
        ou força dos rivais podem afetar a comparação.
      </small>
      <div className="list">
        {[a, b].map((r, i) => {
          const gs = i ? now : before,
            mean = average(gs.map((g) => (g.rating && g.other ? g.other - g.rating : undefined)))
          return (
            <button key={i} disabled={!r.cases.length} onClick={() => cases(i ? 'now' : 'before')}>
              <span>
                {i ? 'Agora' : 'Antes'} · {r.N ? r.n + '/' + r.N : 'Sem base'} · {count(r.distinct)}{' '}
                {r.distinct < 20 ? '· Amostra pequena' : ''}
                <small>
                  {gs.length && gs[0].date
                    ? dateText(gs.at(-1)!.date, true) + ' a ' + dateText(gs[0].date, true) + ' · '
                    : ''}
                  Cobertura {r.coverage}/{gs.length} · {sides.black}{' '}
                  {gs.filter((g) => g.side === 'black').length} · Diferença média de rating{' '}
                  {mean == null ? '—' : fmt(mean)}{' '}
                  {r.interval ? '· IC 95% ' + r.interval.map(percent).join(' a ') : ''}
                </small>
              </span>
              <ChevronRight />
            </button>
          )
        })}
      </div>
      <div className="tools wrap">
        {b.n > 0 && (
          <button className="link" onClick={() => cases('now', 'yes')}>
            {id === 2 ? 'Ver derrotas por tempo' : 'Ver ocorrências'} <ArrowRight />
          </button>
        )}
        {b.cases.some((x) => !x.yes) && (
          <button className="link" onClick={() => cases('now', 'no')}>
            {id === 3 ? 'Ver mates perdidos' : 'Ver demais casos'}
          </button>
        )}
        {needsEngine.includes(id) && (
          <button className="link" onClick={() => dialog('Análise local')}>
            Análise local
          </button>
        )}
        <button onClick={() => set({ metric: '17' })}>Resultados gerais</button>
      </div>
      <Segments />
      {needsEngine.includes(id) && <Comparison before={before} now={now} />}
      <Breakdown gs={all} calc={calc} id={id} />
    </section>
  )
}
