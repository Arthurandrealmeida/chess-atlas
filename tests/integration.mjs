import { launch, url } from './launch.mjs'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
const browser = await launch()
const ctx = await browser.newContext({ serviceWorkers: 'block' })
const page = await ctx.newPage(),
  issues = []
page.on('pageerror', (e) => issues.push(e.message))
const click = async (label) => page.getByRole('button', { name: label, exact: true }).first().click()
const see = async (s) => page.getByText(s, { exact: false }).first().waitFor()
page.setDefaultTimeout(6000)
const item = (id, accuracy) => ({
  url: 'https://www.chess.com/game/live/' + id,
  accuracies: accuracy ? { white: 80, black: 91 } : undefined,
  white: { result: 'win' },
  black: { result: 'resigned' },
  rules: 'chess',
  time_class: 'rapid',
  rated: true,
  pgn: '[Event "Rated"]\n[White "Opponent"]\n[Black "Fixture"]\n[TimeControl "600"]\n[BlackElo "1200"]\n[UTCDate "2026.01.01"]\n[Result "1-0"]\n\n1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6 1-0',
})
const calls = []
let fail = true,
  rich = false,
  block = false
const avatar = 'https://images.chesscomfiles.com/test.png'
await ctx.route(avatar, (route) =>
  route.fulfill({
    contentType: 'image/png',
    body: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
      'base64',
    ),
  }),
)
await ctx.route('https://api.chess.com/**', async (route) => {
  const path = new URL(route.request().url()).pathname
  calls.push(path)
  const j = (json) => route.fulfill({ json, headers: { 'Access-Control-Allow-Origin': '*' } })
  if (path.endsWith('/fixture')) return j({ username: 'Fixture', joined: 1000000000 })
  if (path.endsWith('/opponent')) return j({ username: 'Opponent', avatar })
  if (path.endsWith('/opponent/games/2026/02')) {
    const game = item(3, false)
    game.pgn = game.pgn.replace('Opponent', 'Other').replace('Fixture', 'Opponent')
    return j({ games: [game] })
  }
  if (path.endsWith('/opponent/games/2026/01')) return j({ games: [] })
  if (path.endsWith('/stats')) return j({ chess_rapid: { last: { rating: 1234 } } })
  if (path.endsWith('/archives'))
    return j({
      archives: ['2026/01', '2026/02'].map((m) => 'https://api.chess.com/pub/player/fixture/games/' + m),
    })
  if (path.endsWith('2026/02')) return j({ games: [item(2, rich)] })
  if (fail) return route.abort()
  return j({ games: [item(1, false)] })
})
await ctx.route('**/engine/*.js', (route) =>
  block
    ? route.fulfill({ contentType: 'text/javascript', body: 'throw Error("Test unavailable")' })
    : route.continue(),
)
const launchImport = async (month) => {
  await click('Chess.com')

  if (month) await page.locator('input[type=month]').fill(month)
  if (await page.getByText('Retomar sincronização').count()) await click('Retomar sincronização')
  else await click('Sincronizar')
}
const backup = async () => {
  await click('Perfil')
  await click('Backup e dados')
  const promise = page.waitForEvent('download')
  await click('Exportar backup JSON')
  const b = JSON.parse(readFileSync(await (await promise).path()))
  await click('Fechar')
  return b
}
try {
  await page.goto(url)
  await page.getByLabel('Jogador').fill('Fixture')
  await launchImport()
  await see('CORS')
  await click('Fechar aviso')
  assert.deepEqual(calls.slice(-2), [
    '/pub/player/fixture/games/2026/02',
    '/pub/player/fixture/games/2026/01',
  ])
  assert.equal((await backup()).games.length, 1)
  fail = false
  await click('Perfil')
  await click('Importar e sincronizar')
  await launchImport()
  await see('1 processadas')
  await click('Fechar aviso')
  const data = await backup()
  assert.equal(data.games.length, 2)
  assert.equal(data.p.ratings['Rápidas'], 1234)
  assert.equal(data.games.find((g) => g.url.endsWith('/2')).accuracy.black, undefined)
  rich = true
  await click('Perfil')
  await click('Importar e sincronizar')
  await launchImport('2026-02')
  await see('1 processadas')
  await click('Fechar aviso')
  const merged = await backup()
  assert.equal(merged.games.length, 2)
  assert.equal(merged.games.find((g) => g.url.endsWith('/2')).accuracy.black, 91)
  console.log('PubAPI simulada · meses em ordem, falha, retomada e enriquecimento OK')
  assert.equal(merged.p.joined, 1000000000000)
  await click('Adversários')
  const name = page.getByLabel('Nome do adversário')
  await name.fill('Opponent')
  assert.equal(
    calls.some((x) => x.endsWith('/opponent')),
    false,
  )
  await click('Buscar adversário')
  await page.locator('.rivalSearch img').evaluate((img) => img.decode())
  await page.locator('.bars').waitFor()
  await click('Partidas')
  await page
    .locator('.game img')
    .first()
    .evaluate((img) => img.decode())
  assert.equal(calls.filter((x) => x.endsWith('/opponent')).length, 1)
  console.log('Foto após busca e cache de adversário OK')
  await click('Adversários')
  await name.fill('Opponent')
  await click('Buscar adversário')
  await click('Importar perfil adversário')
  assert.equal(await page.getByLabel('Jogador').inputValue(), 'Opponent')
  await click('Sincronizar')
  await see('1 processadas')
  await click('Fechar aviso')
  await page.getByLabel('Cor do adversário').selectOption('black')
  await page.locator('.shared table').waitFor()
  assert.equal((await backup()).games.length, 2)
  await click('Partidas')
  console.log('Comparação em posição comum com perfis separados OK')
  await page.locator('.game button').first().click()
  await click('Analisar')
  await click('Pausar análise')
  await click('Perfil')
  await click('Análise local · 1')
  await click('Retomar fila')
  await see('Análise concluída')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('.moves .active').innerText(), '1. e4')
  const point = (await backup()).games.find((g) => g.analysis).analysis.points[1]
  assert.ok(point.depth > 0 && point.pv.length)
  console.log('Fila real, pausa, retomada, lado preto e teclado OK')
  await click('Partidas')
  await page.locator('.game:not(.labels)').last().locator('button').first().click()
  assert.deepEqual(issues, [])
  block = true
  const alert = page.waitForEvent('dialog', { timeout: 32000 })
  const trigger = click('Analisar')
  const dialog = await alert
  assert.match(dialog.message(), /Stockfish/)
  await dialog.accept()
  await trigger
  await click('Biblioteca')
  await see('Minha biblioteca')
  // Playwright reports the exception injected into the broken Worker script.
  assert.deepEqual(issues, ['Test unavailable'])
  console.log('Falha da engine isolada OK')
} catch (e) {
  console.error(String(e).slice(0, 500), (await page.locator('body').innerText()).slice(-580))
  process.exitCode = 1
} finally {
  await browser.close()
}
