import { afterEach, expect, it, vi } from 'vitest'
import { parseRoute } from '../src/routing'
import { readCamera, readFilters, readParams, savePreference } from '../src/services/preferences'

afterEach(() => vi.unstubAllGlobals())

it('preserva o endereço de replay e recupera uma rota desconhecida', () => {
  expect(parseRoute('#replay?id=abc%3A1&ply=4')).toEqual({
    page: 'replay',
    params: { id: 'abc:1', ply: '4' },
  })
  expect(parseRoute('#constructor').page).toBe('evolucao')
  expect(parseRoute('').page).toBe('evolucao')
})

it('ignora preferências corrompidas e armazenamento indisponível', () => {
  const storage = {
    getItem: vi.fn(),
    setItem: () => {
      throw Error('Cota')
    },
  }
  vi.stubGlobal('window', { localStorage: storage, sessionStorage: storage })
  storage.getItem
    .mockReturnValueOnce('{')
    .mockReturnValueOnce('[1,2,0]')
    .mockReturnValueOnce('{"id":{}}')
  expect(readFilters('test')).toEqual([])
  expect(readCamera('test')).toEqual([0, 0, 1])
  expect(readParams('test')).toEqual({})
  expect(() => savePreference('sessionStorage', 'test', [])).not.toThrow()
})

it('lê as chaves de filtros e câmera já gravadas pelo Atlas', () => {
  const getItem = vi.fn().mockReturnValueOnce('["Blitz","30"]').mockReturnValueOnce('[2,4,1.5]')
  vi.stubGlobal('window', { localStorage: { getItem }, sessionStorage: { getItem } })
  expect(readFilters('a')).toEqual(['Blitz', '30'])
  expect(readCamera('a')).toEqual([2, 4, 1.5])
  expect(getItem.mock.calls).toEqual([['filters-v2-a'], ['acam2']])
})
