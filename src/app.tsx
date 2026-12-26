import { createContext, useContext, useState, type ReactNode } from 'react'
import { ChevronDown, X, Search } from 'lucide-react'
import type { Attempt, Collection, Game, Note, Profile, SpeedFilter } from './types'
import type { useAnalysis } from './services/analysis'
import { pageLabels, type useRoute } from './routing'
export type { Params } from './routing'
export type AppState = ReturnType<typeof useRoute> & {
  p: Profile
  games: Game[]
  notes: Note[]
  collections: Collection[]
  attempts: Attempt[]
  profiles: Profile[]
  speed: SpeedFilter
  period: string
  filters: (speed: SpeedFilter, period: string) => void
  dialog: (name: string) => void
  choose: (id: string) => void
  engine: ReturnType<typeof useAnalysis>
}
export const Context = createContext<AppState>(null!)
export const useApp = () => useContext(Context)
export function Select({
  value,
  items,
  label,
  onChange,
}: {
  value: string
  items: (string | [string, string])[]
  label: string
  onChange: (x: string) => void
}) {
  const options = items.map((x) => (typeof x === 'string' ? [x, x] : x))
  return (
    <label className="select">
      <span>{options.find((x) => x[0] === value)?.[1] || label}</span>
      <ChevronDown />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  )
}
export function SearchBox({
  value,
  change,
  hint = 'Buscar adversário',
}: {
  value: string
  change: (s: string) => void
  hint?: string
}) {
  return (
    <label className="search">
      <Search />
      <input
        aria-label={hint}
        placeholder={hint}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  return (
    <dialog
      aria-label={title}
      ref={(el) => {
        if (el && !el.open) el.showModal()
      }}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section className="stack">
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="Fechar" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function Header({ children, sub }: { children?: ReactNode; sub?: string }) {
  const { p, page, go } = useApp()
  return (
    <header>
      <div>
        <div className="crumb">
          <button onClick={() => go('evolucao', {})}>Chess Atlas</button>
          <span>/</span>
          <strong>{pageLabels[page === 'replay' ? 'partidas' : page]}</strong>
          {p.demo && <small className="demo">Demonstração</small>}
        </div>
        {sub && <small>{sub}</small>}
      </div>
      <div className="tools">{children}</div>
    </header>
  )
}
export function Tabs({
  names,
  value,
  change,
  children,
}: {
  names: string[]
  value: number
  change: (n: number) => void
  children?: ReactNode
}) {
  return (
    <div className="tabs">
      {names.map((s, i) => (
        <button key={s} aria-pressed={value === i} onClick={() => change(i)}>
          {s}
        </button>
      ))}
      {children}
    </div>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
export function Filter() {
  const { games, speed, period, filters } = useApp()
  const opts: [string, string][] = [
    ['all', 'Desde a criação da conta'],
    ...['7', '30', '90'].map((x) => [x, 'Últimos ' + x + ' dias'] as [string, string]),
    ...['20', '50', '100'].map((x) => ['n' + x, 'Últimas ' + x + ' partidas'] as [string, string]),
    ['n', 'Outras quantidades'],
    ['custom', 'Intervalo personalizado'],
  ]
  const [custom, open] = useState('')
  return (
    <>
      <Select
        label="Ritmo"
        value={speed}
        items={['Todos os ritmos', ...new Set(games.map((g) => g.speed))]}
        onChange={(s) => filters(s as SpeedFilter, period)}
      />
      <Select
        label="Período"
        value={period}
        items={
          opts.some((a) => a[0] === period)
            ? opts
            : [
                [
                  period,
                  period.startsWith('n')
                    ? 'Últimas ' + period.slice(1) + ' partidas'
                    : 'Período escolhido',
                ],
                ...opts,
              ]
        }
        onChange={(s) => (s === 'custom' || s === 'n' ? open(s) : filters(speed, s))}
      />
      {custom && (
        <Modal title="Período" close={() => open('')}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget),
                a = String(data.get('a')),
                b = String(data.get('b'))
              if (custom === 'custom' && b < a) return alert('Confira as datas')
              filters(speed, custom === 'n' ? 'n' + a : a + '_' + b)
              open('')
            }}
          >
            {custom === 'n' ? (
              <label>
                Quantidade por grupo <input type="number" name="a" required min="1" max="50000" />
              </label>
            ) : (
              <>
                <label>
                  De <input type="date" name="a" required />
                </label>
                <label>
                  Até <input type="date" name="b" required />
                </label>
              </>
            )}
            <button className="primary">Aplicar</button>
          </form>
        </Modal>
      )}
    </>
  )
}
