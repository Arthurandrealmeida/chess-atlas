import { expect, it } from 'vitest'
import { demo } from '../src/core/demo'
import { parseEntry } from '../src/core/import'
import { exportPgn } from '../src/services/export'
import { validateBackup } from '../src/services/backup'
import { recurring } from '../src/core/weak'
import { noteId } from '../src/types'
import { groupedInterval } from '../src/core/stats'
import { questions } from '../src/core/train'
import { position, legal } from '../src/core/chess'
const games = demo(30).map((e) => parseEntry(e, 'demo', 'Atlas'))
const g = games[0]
it('backup com posição adulterada ou perfil alheio é recusado', async () => {
  const b = {
    p: { id: 'demo', name: 'Atlas', demo: true },
    version: 1,
    notes: [],
    games: [g],
    collections: [],
    attempts: [],
  }
  expect((await validateBackup(JSON.stringify(b))).games[0].id).toBe(g.id)
  await expect(
    validateBackup(JSON.stringify({ ...b, games: [{ ...g, profile: 'outra' }] })),
  ).rejects.toThrow()
  await expect(validateBackup(JSON.stringify({ ...b, games: [{ ...g, steps: [] }] }))).rejects.toThrow()
  await expect(
    validateBackup(JSON.stringify({ ...b, games: [{ ...g, url: 'javascript:alert(1)' }] })),
  ).rejects.toThrow()
})
it('nota e variante exportadas preservam a linha principal', () => {
  const pgn = exportPgn(
    [g],
    [
      {
        game: g.id,
        id: noteId(g, 0),
        profile: 'demo',
        ply: 0,
        text: 'Análise {pessoal}',
        variation: 'd4 d5',
        collections: [],
      },
    ],
  )
  expect(pgn).toContain('d4')
  expect(pgn).toContain('pessoal')
  expect(parseEntry({ pgn }, 'demo', 'Atlas').steps.map((s) => s.uci)).toEqual(g.steps.map((s) => s.uci))
})
it('PGN parcial, variante e resultado divergente são rejeitados por partida', () => {
  for (const pgn of [
    g.pgn + ' {nota',
    g.pgn + ' (',
    '[Variant "Crazyhouse"]\n' + g.pgn,
    g.pgn.replace(/\[Result "[^"]+"\]/, '[Result "*"]'),
  ])
    expect(() => parseEntry({ pgn }, 'demo', 'Atlas')).toThrow()
})
it('somente problemas sustentados por ocorrências recebem prioridade', () => {
  expect(recurring([g])).toHaveLength(0)
  const all = Array.from({ length: 8 }, (_, i) => ({ ...games[6], id: 'm' + i }))
  const f = recurring(all)[0]
  expect(f.missed).toBe(8)
  expect(f.training?.ply).toBe('0')
  expect(questions(all, [])).toHaveLength(1)
})
it('incerteza por jogo agrupado e limite de suporte', () => {
  const cases = games.flatMap((g, i) => [0, 1].map((j) => ({ g, i: j, yes: i % 2 === 0 })))
  expect(groupedInterval(cases.slice(0, 10))).toBeUndefined()
  const ci = groupedInterval(cases)!
  expect(ci[0]).toBeLessThan(50)
  expect(ci[1]).toBeGreaterThan(50)
})
it('enumera as quatro promoções legais', () => {
  const moves = legal(position('4k3/P7/8/8/8/8/8/4K3 w - - 0 1'))
  expect(moves.filter((m) => m.startsWith('a7a8'))).toEqual(['a7a8q', 'a7a8r', 'a7a8b', 'a7a8n'])
})

it('recusa dados inconsistentes antes de substituir o perfil local', async () => {
  const backup = {
    version: 1,
    p: { id: 'demo', demo: true, name: 'Atlas' },
    games: [g],
    notes: [],
    collections: [],
    attempts: [],
  }
  const collection = { id: 'a', profile: 'demo', name: 'Meus jogos', cover: 0, order: 0 }
  const invalid = [
    { ...backup, p: { id: 12, name: 'Atlas' }, games: [] },
    { ...backup, collections: [collection, collection] },
    { ...backup, games: [{ ...g, steps: g.steps.map((s) => ({ ...s, material: 999 })) }] },
    { ...backup, games: [{ ...g, analysis: { config: 'test', complete: true, points: {} } }] },
    {
      ...backup,
      games: [
        {
          ...g,
          analysis: { config: 'test', complete: false, points: { '-1': { cp: 1, depth: 2, pv: [] } } },
        },
      ],
    },
  ]
  for (const data of invalid) await expect(validateBackup(JSON.stringify(data))).rejects.toThrow()
})
