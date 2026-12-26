import { afterEach, expect, it, vi } from 'vitest'
import { parseEntry, urlOf } from '../src/core/import'
import { api } from '../src/services/sync'
import { running } from '../src/services/importControl'

it('normaliza somente o caminho da partida, sem consultar os parâmetros', () => {
  expect(urlOf('https://chess.com/pt/game/live/42?next=daily')).toBe(
    'https://www.chess.com/game/live/42',
  )
  expect(urlOf('https://www.chess.com/DAILY/game/43#info')).toBe('https://www.chess.com/game/daily/43')
  expect(urlOf('https://chess.com.evil.test/game/live/42')).toBeUndefined()
})

it('preserva ponto e vírgula dentro de um comentário PGN', () => {
  const pgn = '[White "Atlas"]\n[Black "Fixture"]\n[Result "1-0"]\n\n1.e4 {centro; espaço} e5 1-0'
  expect(parseEntry({ pgn }, 'test', 'Atlas').steps[1].comment).toBe('centro; espaço')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('cancela a espera do servidor imediatamente, sem enviar outra requisição', async () => {
  vi.useFakeTimers()
  const controller = new AbortController()
  const fetch = vi
    .fn()
    .mockResolvedValue(new Response('', { status: 429, headers: { 'Retry-After': '60' } }))
  vi.stubGlobal('fetch', fetch)
  const result = api('fixture', { signal: controller.signal, paused: false })
  const rejected = expect(result).rejects.toMatchObject({ name: 'AbortError' })
  await vi.advanceTimersByTimeAsync(1)
  controller.abort()
  await vi.advanceTimersByTimeAsync(0)
  const pending = vi.getTimerCount()
  await vi.advanceTimersByTimeAsync(60000)
  await rejected
  expect(pending).toBe(0)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('PubAPI simulada respeita Retry-After e não envia credenciais', async () => {
  vi.useFakeTimers()
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response('', { status: 429, headers: { 'Retry-After': '2' } }))
    .mockResolvedValueOnce(Response.json({ games: [] }))
  vi.stubGlobal('fetch', fetch)
  const result = api('fixture/games/2026/01', { signal: new AbortController().signal, paused: false })
  await vi.advanceTimersByTimeAsync(1900)
  expect(fetch).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(101)
  expect(await result).toEqual({ games: [] })
  expect(fetch.mock.calls[0][1].credentials).toBe('omit')
})
it('pausa, retomada e cancelamento', async () => {
  const c = new AbortController(),
    state = { paused: true, signal: c.signal }
  const r = running(state)
  state.paused = false
  await r
  c.abort()
  await expect(running(state)).rejects.toThrow()
})
