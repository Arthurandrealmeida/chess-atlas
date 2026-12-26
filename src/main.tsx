import { useEffect, useState, lazy, Suspense, type ReactNode } from 'react'
import { Spinner, Loading } from './components/Loading'
import { createRoot } from 'react-dom/client'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  TrendingUp,
  History,
  ChartNoAxesColumnIncreasing,
  Crosshair,
  Users,
  Bookmark,
  Pause,
  Play,
  X,
} from 'lucide-react'
import { Context } from './app'
import { useRoute, pageLabels, sections, type Page } from './routing'
import { readFilters, savePreference, readProfileId, saveProfileId } from './services/preferences'
import { useImport } from './services/useImport'
import { useGames } from './services/gameFeed'
import { db, byProfile } from './services/db'
import { useAnalysis } from './services/analysis'
import { Account, Importer } from './features/Profile'
import type { Start } from './services/importControl'
import { Avatar } from './components/Avatar'
import type { Profile, SpeedFilter } from './types'
import './style.css'
const views = {
  evolucao: lazy(() => import('./features/Evolution')),
  universo: lazy(() => import('./features/Universe')),
  partidas: lazy(() => import('./features/Games')),
  estatisticas: lazy(() => import('./features/Stats')),
  treinamento: lazy(() => import('./features/Training')),
  adversarios: lazy(() => import('./features/Rivals')),
  biblioteca: lazy(() => import('./features/Library')),
  replay: lazy(() => import('./features/Replay')),
} satisfies Record<Page, unknown>

const icons = {
  evolucao: TrendingUp,
  universo: MapIcon,
  partidas: History,
  estatisticas: ChartNoAxesColumnIncreasing,
  treinamento: Crosshair,
  adversarios: Users,
  biblioteca: Bookmark,
}

function MapIcon() {
  return (
    <svg viewBox="0 0 28 28" fill="none" stroke="currentColor">
      <path d="m6 22 8-17 10 13-18 4" />
      {[
        [6, 22],
        [14, 5],
        [24, 18],
        [11, 13],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="2.4" fill="var(--bg)" />
      ))}
    </svg>
  )
}

function Workspace({
  p,
  profiles,
  choose,
  start,
}: {
  p: Profile
  profiles: Profile[]
  choose: (s: string) => void
  start: Start
}) {
  const id = p.id
  const route = useRoute(id),
    { page, go } = route
  const { games, loading } = useGames(id)
  const notes = useLiveQuery(() => byProfile(db.notes, id), [id], [])
  const attempts = useLiveQuery(() => byProfile(db.attempts, id), [id])
  const collections = useLiveQuery(() => byProfile(db.collections, id), [id], [])
  const [modal, dialog] = useState(''),
    engine = useAnalysis(p)
  const [filter, update] = useState(() => readFilters(id))
  const filters = (speed: SpeedFilter, period: string) => {
    if (route.params.range) route.set({ range: '' })
    update([speed, period])
    savePreference('localStorage', 'filters-v2-' + id, [speed, period])
  }
  if (!games || !attempts) return <Loading title="Carregando histórico…" detail={loading} />
  const speed: SpeedFilter = games.find((g) => g.speed === filter[0])?.speed ?? 'Todos os ritmos'
  const View = views[page]
  return (
    <Context.Provider
      value={{
        p,
        profiles,
        games,
        notes,
        collections,
        attempts,
        ...route,
        choose,
        dialog,
        engine,
        speed,
        period: filter[1] || 'all',
        filters,
      }}
    >
      <nav>
        <img className="logo" alt="Chess Atlas" src="/cavalo.svg" />
        {sections.map((section) => {
          const Icon = icons[section]
          const label = pageLabels[section]
          const active = page === 'replay' ? 'partidas' : page
          const reset = section === page || section === 'adversarios' || section === 'universo'
          return (
            <button
              aria-label={label}
              aria-current={active === section ? 'page' : undefined}
              data-label={label}
              key={section}
              onClick={() => go(section, reset ? {} : undefined)}
            >
              <Icon />
            </button>
          )
        })}
        <button
          className="profile"
          aria-label="Perfil"
          data-label="Perfil"
          onClick={() => dialog('menu')}
        >
          <Avatar name={p.name} url={p.avatar} />
        </button>
      </nav>
      <main>
        <Suspense fallback={<Loading />}>
          <View
            key={
              page === 'treinamento'
                ? JSON.stringify(route.params)
                : page === 'replay'
                  ? route.params.id
                  : page
            }
          />
        </Suspense>
      </main>
      {modal && (
        <Account
          name={modal}
          start={(...args) => {
            dialog('')
            start(...args)
          }}
        />
      )}
      {engine.status && (
        <div role="status" className="status">
          <Spinner />
          <span>{engine.status}</span>
          <button aria-label="Pausar análise" onClick={engine.stop}>
            <Pause />
          </button>
        </div>
      )}
    </Context.Provider>
  )
}
function App() {
  const profiles = useLiveQuery(() => db.profiles.toArray(), [], undefined)
  const [id, change] = useState(readProfileId)
  const [offline, off] = useState(!navigator.onLine)
  useEffect(() => {
    const notify = () => off(!navigator.onLine)
    window.addEventListener('online', notify)
    window.addEventListener('offline', notify)
    return () => {
      window.removeEventListener('online', notify)
      window.removeEventListener('offline', notify)
    }
  }, [])
  const choose = (s: string) => {
    saveProfileId(s)
    history.replaceState(null, '', '#evolucao')
    change(s)
    if (s === id) location.reload()
  }
  const { start, info, active, paused, toggle, dismiss } = useImport(id, choose)
  if (!profiles) return <Loading />
  const p = profiles.find((x) => x.id === id)
  let content: ReactNode
  if (p) content = <Workspace key={p.id} p={p} choose={choose} profiles={profiles} start={start} />
  else
    content = (
      <div className="welcome">
        <div className="intro">
          <div className="brand">
            <img src="/cavalo.svg" alt="" />
            Chess Atlas
          </div>
          <h1>Seu xadrez, lance a lance.</h1>
          <p>Descubra onde você melhorou e treine posições das suas partidas.</p>
          <img className="tree" src="/linhas.svg" alt="Ramificações das aberturas na demonstração" />
        </div>
        <Importer start={start} profiles={profiles} choose={choose}>
          <h2>Importar partidas</h2>
          <p>Use apenas partidas encerradas. Seu histórico fica neste navegador.</p>
        </Importer>
      </div>
    )
  return (
    <>
      {content}
      {offline && <div className="offline">Sem conexão</div>}
      {info && (
        <div className="status" role="status">
          {active && !paused && <Spinner />}
          <span>{info}</span>
          {active && (
            <button aria-label={paused ? 'Retomar' : 'Pausar'} onClick={toggle}>
              {paused ? <Play /> : <Pause />}
            </button>
          )}
          <button aria-label={active ? 'Cancelar' : 'Fechar aviso'} onClick={dismiss}>
            <X />
          </button>
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
