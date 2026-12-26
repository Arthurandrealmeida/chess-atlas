import { progress } from '../core/progress'
import type { Extra, Profile } from '../types'
import { db } from './db'
import { ingest } from './import'
import { running, waitFor, type Control, type Progress } from './importControl'

function retryDelay(header: string | null, attempt: number) {
  const fallback = 2000 * (attempt + 1)
  if (!header) return fallback
  const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now()
  return Number.isFinite(delay) ? Math.max(1000, delay) : fallback
}

export async function api<T>(path: string, c: Control): Promise<T> {
  for (let retry = 0; ; retry++) {
    await running(c)
    let res: Response
    try {
      res = await fetch('https://api.chess.com/pub/player/' + path, {
        signal: AbortSignal.any([c.signal, AbortSignal.timeout(30000)]),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-cache',
        redirect: 'error',
      })
    } catch {
      c.signal.throwIfAborted()
      throw Error('Conexão, limite de tempo ou CORS. Tente novamente ou use PGN.')
    }
    if (res.ok) return res.json()
    if (res.status === 404) throw Error('Perfil ou mês não encontrado')
    const after = res.headers.get('Retry-After')
    const delay = retryDelay(after, retry)
    if (retry >= 2 || !(res.status === 429 || res.status >= 500) || delay > 60000)
      throw Error('Chess.com · HTTP ' + res.status + '. Retome mais tarde.')
    await waitFor(delay, c.signal)
  }
}
export async function sync(
  profile: Profile,
  c: Control,
  show: Progress,
  first: () => void,
  month?: string,
) {
  const user = profile.name.toLowerCase()
  if (!/^[a-z0-9_-]{2,50}$/.test(user)) throw Error('Confira o usuário público')
  const account = await api<{ username: string; joined?: number; avatar?: string }>(user, c)
  if (account.username.toLowerCase() !== user)
    throw Error('O usuário retornado não corresponde ao perfil.')
  const base = user + '/games/'
  const current = new Date().toISOString().slice(0, 7).replace('-', '/')
  const previous = { ...profile.sync }
  const list = month
    ? [month]
    : profile.remaining?.length
      ? profile.remaining
      : (await api<{ archives: string[] }>(base + 'archives', c)).archives
          .map((url) => url.slice(-7))
          .reverse()
          .filter(
            (m) =>
              !previous[m] ||
              m === current ||
              previous[m] < Date.parse(m.replace('/', '-') + '-01') + 32 * 86400000,
          )
  if (!list.length) {
    await db.profiles.update(profile.id, {
      joined: account.joined ? account.joined * 1000 : profile.joined,
      avatar: account.avatar,
    })
    throw Error('Nenhum mês novo disponível.')
  }
  let ratings = profile.ratings
  try {
    const stats = await api<Record<string, { last?: { rating: number } }>>(user + '/stats', c)
    ratings = Object.fromEntries(
      [
        ['Rápidas', 'chess_rapid'],
        ['Blitz', 'chess_blitz'],
        ['Bullet', 'chess_bullet'],
        ['Diárias', 'chess_daily'],
      ].flatMap(([label, k]) => (stats[k]?.last?.rating ? [[label, stats[k].last.rating]] : [])),
    )
  } catch {
    c.signal.throwIfAborted()
  }
  await running(c)
  await db.profiles.put({
    ...profile,
    ratings,
    joined: account.joined ? account.joined * 1000 : profile.joined,
    avatar: account.avatar,
    remaining: list,
  })
  let total = 0
  const now = c.now ?? (() => performance.now())
  const started = now()
  for (let i = 0; i < list.length; i++) {
    await running(c)
    const m = list[i]
    if (!/^\d{4}\/\d\d$/.test(m)) throw Error('Arquivo mensal inválido')
    const label = m + ' · ' + progress(i, list.length, now() - started, 'meses concluídos')
    show(label)
    const { games } = await api<{ games: (Extra & { pgn: string })[] }>(base + m, c)
    if (games.length) {
      const n = await ingest(
        { profile, entries: games.map((extra) => ({ extra, pgn: extra.pgn })) },
        c,
        (s) => show(list.length === 1 ? m + ' · ' + s : label + ' · ' + s.split(' · ')[0] + ' no mês'),
        () => {
          if (!total) first()
        },
      )
      total += n
    }
    await running(c)
    previous[m] = Date.now()
    await db.profiles.update(profile.id, { sync: previous, remaining: list.slice(i + 1) })
  }
  return total
}
