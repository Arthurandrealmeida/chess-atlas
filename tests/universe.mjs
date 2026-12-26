import assert from 'node:assert/strict'
import { launch, url } from './launch.mjs'
const browser = await launch()
try {
  const pg = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1366, height: 768 } })
  pg.setDefaultTimeout(7500)
  const errors = []
  pg.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => pg.getByRole('button', { name, exact: true }).first().click()
  const line = '1.e4 e5 2.f4 d5 3.exd5 Qxd5 4.Nc3 Qd4 5.Nf3 '
  const pgn = (name, tail) =>
    '[White "Atlas"]\n[Black "' +
    name +
    '"]\n[Result "1-0"]\n[UTCDate "2025.01.01"]\n\n' +
    line +
    tail +
    ' 1-0'
  await pg.goto(url)
  await pg.getByLabel('Jogador').fill('Atlas')
  await pg.getByLabel('Texto PGN').fill(pgn('Um', 'Qb4 6.a3 Qc5') + '\n\n' + pgn('Dois', 'Qxf4 6.d4 e4'))
  await click('Importar partidas')
  await pg
    .getByText(/2 processadas/)
    .first()
    .waitFor()
  await click('Fechar aviso')
  await click('Universo')
  const move = (s) => pg.locator('.position-dot[aria-label^="' + s + ' ·"]')
  await move('Qd4').locator('.dot').click()
  const panel = pg.locator('aside')
  const step = panel.locator('.map-steps button')
  const choices = async () =>
    pg.locator('[data-continuation]').evaluateAll((ns) => ns.map((n) => n.dataset.continuation).sort())
  await panel.waitFor()
  assert.deepEqual(await choices(), ['Nf3', 'Qb4', 'Qxf4'])
  await step.last().click()
  assert.deepEqual(await choices(), ['Qb4', 'Qxf4'])
  await panel.locator('.list button').filter({ hasText: 'Qxf4' }).click()
  await step.first().click()
  await step.last().click()
  assert.equal(await panel.locator('h2').innerText(), 'Qxf4')
  await step.last().click()
  await step.last().click()
  assert.equal(await step.last().isDisabled(), true)
  await click('Explorar no tabuleiro')
  await click('Voltar um lance')
  await click('Avançar um lance')
  assert.equal(await pg.getByRole('button', { name: 'Avançar um lance' }).isDisabled(), true)
  await click('Partidas')
  await click('Universo')
  await pg.locator('.map').waitFor()
  assert.equal(
    await pg.getByRole('button', { name: 'Mapa', exact: true }).getAttribute('aria-pressed'),
    'true',
  )
  const rows = await pg.evaluate(async () => {
    const db = await new Promise((ok) => {
      const r = indexedDB.open('chess-atlas')
      r.onsuccess = () => ok(r.result)
    })
    const tx = db.transaction(['profiles', 'games', 'summaries'])
    const data = await Promise.all(
      ['profiles', 'games', 'summaries'].map(
        (name) =>
          new Promise((ok) => {
            const r = tx.objectStore(name).getAll()
            r.onsuccess = () => ok(r.result)
          }),
      ),
    )
    db.close()
    return { profile: data[0][0], games: data[1], sizes: data[2].map((s) => s.index.length) }
  })
  assert.deepEqual(rows.sizes, [26, 26])
  console.log('Mapa inicial, divisão após oito meios-lances, avanço, volta e fim da partida OK')

  const old = await browser.newPage({ serviceWorkers: 'block' })
  old.setDefaultTimeout(7500)
  await old.goto(url + 'cavalo.svg')
  await old.evaluate(async ({ profile, games }) => {
    const db = await new Promise((ok, fail) => {
      const req = indexedDB.open('chess-atlas', 20)
      req.onupgradeneeded = () => {
        const db = req.result
        for (const table of ['games', 'profiles', 'notes', 'collections', 'attempts', 'checkpoints']) {
          const t = db.createObjectStore(table, { keyPath: 'id' })
          if (table !== 'profiles') t.createIndex('profile', 'profile')
          if (table === 'games') {
            t.createIndex('[profile+date]', ['profile', 'date'])
            t.createIndex('[profile+opening]', ['profile', 'opening'])
            for (const g of games) t.put(g)
          }
          if (table === 'profiles') t.put(profile)
          if (table === 'attempts') t.createIndex('due', 'due')
          if (table === 'notes') t.createIndex('game', 'game')
          if (table === 'checkpoints')
            t.put({
              id: games[0].id,
              profile: profile.id,
              analysis: { config: 'test', complete: false, points: {} },
            })
        }
      }
      req.onsuccess = () => ok(req.result)
      req.onerror = fail
    })
    db.close()
    localStorage.setItem('profile', profile.id)
  }, rows)
  await old.goto(url + '#universo')
  await old.locator('.position-dot[aria-label^="Qd4 ·"]').waitFor()
  const migrated = await old.evaluate(async () => {
    const db = await new Promise((ok) => {
      const req = indexedDB.open('chess-atlas')
      req.onsuccess = () => ok(req.result)
    })
    const names = ['games', 'summaries', 'revisions', 'checkpoints']
    const tx = db.transaction(names)
    const counts = await Promise.all(
      names.map(
        (name) =>
          new Promise((ok) => {
            const r = tx.objectStore(name).count()
            r.onsuccess = () => ok(r.result)
          }),
      ),
    )
    db.close()
    return [db.version, ...counts]
  })
  assert.deepEqual(migrated, [30, 2, 2, 1, 1])
  assert.deepEqual(errors, [])
  console.log('Migração v2 para v3 com partidas, índices e análise parcial preservados OK')
} finally {
  await browser.close()
}
