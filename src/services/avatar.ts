const cache = new Map<string, Promise<string | undefined>>()
let queue: Promise<unknown> = Promise.resolve()
let pausedUntil = 0
export function photoUrl(value?: string) {
  if (!value) return
  try {
    const u = new URL(value)
    if (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      ['images.chesscomfiles.com', 'images.chess.com'].includes(u.hostname)
    )
      return u.href
  } catch {
    /* Imagem inválida. */
  }
}
export function publicPhoto(name: string, active: () => boolean) {
  const user = name.toLowerCase()
  if (!/^[a-z0-9_-]{2,50}$/.test(user)) return Promise.resolve(undefined)
  const previous = cache.get(user)
  if (previous) return previous
  const task = queue.then(async () => {
    if (!active() || Date.now() < pausedUntil) {
      cache.delete(user)
      return
    }
    try {
      const res = await fetch('https://api.chess.com/pub/player/' + user, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        signal: AbortSignal.timeout(6500),
      })
      if (res.status === 429)
        pausedUntil = Date.now() + Math.max(60, Number(res.headers.get('Retry-After')) || 60) * 1000
      if (!res.ok) {
        if (res.status !== 404) cache.delete(user)
        return
      }
      const data = await res.json()
      if (data.username?.toLowerCase() === user) return photoUrl(data.avatar)
    } catch {
      cache.delete(user)
    }
  })
  queue = task.then(() => new Promise((resolve) => setTimeout(resolve, 180)))
  if (cache.size >= 300) cache.delete(cache.keys().next().value!)
  cache.set(user, task)
  return task
}
