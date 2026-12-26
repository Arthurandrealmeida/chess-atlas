import type { Color } from 'chessops'
export type Speed = 'Rápidas' | 'Blitz' | 'Bullet' | 'Diárias' | 'Clássicas' | 'Sem ritmo'
export type Side = Color
export type Result = 'Vitória' | 'Empate' | 'Derrota'
export type Score = { cp?: number; mate?: number; pv: string[]; depth: number }
export type Analysis = {
  config: string
  points: Record<number, Score>
  verified?: Record<number, Score>
  complete: boolean
}
export type Step = {
  san: string
  uci: string
  fen: string
  clock?: number
  comment?: string
  eval?: string
  material: number
  end: boolean
  book?: string
  mates?: string[]
}
export type Game = {
  id: string
  profile: string
  url?: string
  source: 'PGN' | 'Chess.com' | 'Demonstração'
  date: number
  timed: boolean
  speed: Speed
  tc: string
  duration?: number
  end: string
  timeout?: boolean
  result: Result
  side: Side
  opponent: string
  white: string
  black: string
  rating?: number
  other?: number
  rated?: boolean
  bot: boolean
  pgn: string
  attached?: string[]
  steps: Step[]
  eco?: string
  opening: string
  line?: string
  exit: number
  accuracy: Partial<Record<Side, number>>
  accuracySource?: string
  analysis?: Analysis
  version: number
}
export type Extra = {
  url?: string
  end_time?: number
  start_time?: number
  time_class?: string
  rules?: string
  rated?: boolean
  accuracies?: Game['accuracy']
  white?: { result?: string }
  black?: { result?: string }
}
export type Entry = { pgn: string; extra?: Extra }
export type Note = {
  id: string
  profile: string
  game: string
  ply: number
  star?: boolean
  text?: string
  tags?: string
  variation?: string
  links?: string[]
  collections: string[]
}
export type Collection = { id: string; profile: string; name: string; cover: number; order: number }
export type Attempt = {
  id: string
  profile: string
  game: string
  ply: number
  tries: number
  right: number
  hints: number
  stage: number
  due: number
  ms: number
  last: string
  solved: boolean
  events?: { date: number; move: string; correct: boolean; hint: number; ms: number }[]
}
export type SpeedFilter = Speed | 'Todos os ritmos'
export type Profile = {
  joined?: number
  avatar?: string
  id: string
  name: string
  demo?: boolean
  sync?: Record<string, number>
  remaining?: string[]
  size?: number
  gap?: number
  plan?: number
  queue?: string[]
  errors?: string[]
  threshold?: number
  session?: string[]
  day?: string
  ratings?: Record<string, number>
}
export const sides = { white: 'Brancas', black: 'Pretas' }
export const speeds: Speed[] = ['Rápidas', 'Blitz', 'Bullet', 'Diárias', 'Clássicas', 'Sem ritmo']
export function key(fen: string) {
  return fen.split(' ', 4).join(' ')
}
export const own = (g: Game, i: number) => g.steps[i].fen.split(' ')[1] === g.side[0]
export const noteId = (g: Game, i = -1) => g.id + '@' + i
export const average = (vs: (number | undefined)[]) => {
  const real = vs.filter((x): x is number => x != null && Number.isFinite(x))
  return real.length ? real.reduce((a, b) => a + b, 0) / real.length : undefined
}
export const fmt = (n: number, d = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: d })
const dateFormats = [false, true].map(
  (full) =>
    new Intl.DateTimeFormat('pt-BR', {
      day: 'numeric',
      month: 'short',
      year: full ? 'numeric' : undefined,
    }),
)
export const dateText = (date: number, full = false) =>
  date && Math.abs(date) <= 8.64e15
    ? dateFormats[Number(full)].format(date).replaceAll(' de ', ' ').replace('.', '')
    : '—'
export const timeText = (n?: number) =>
  n == null ? '—' : Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
export const rate = (a: number, b: number) => (b ? (a / b) * 100 : undefined)
export const percent = (n?: number) => (n == null ? '—' : fmt(n) + '%')
export const count = (n: number) => fmt(n) + ' partida' + (n === 1 ? '' : 's')
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
export const lookup = (g: Game, i: number) =>
  g.steps
    .slice(1, i + 1)
    .map((s) => s.san)
    .join(' ')
