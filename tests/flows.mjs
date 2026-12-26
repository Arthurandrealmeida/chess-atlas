import { launch, url } from './launch.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const browser = await launch()
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
const pg = await ctx.newPage(),
  errors = []
pg.on('pageerror', (e) => {
  errors.push(e)
  console.error('pageerror', e)
})
pg.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 260))
})
pg.setDefaultTimeout(6500)
const button = (name) => pg.getByRole('button', { name, exact: true }).first()
const click = (name) => button(name).click()
const wait = async (selector) => pg.locator(selector).first().waitFor()
const see = async (str) => pg.getByText(str, { exact: false }).first().waitFor()
const day = new Date().toISOString().slice(0, 10).replaceAll('-', '.')
const mate =
  '[Event "Rated Test"]\n[UTCDate "' +
  day +
  '"]\n[UTCTime "14:00:00"]\n[White "Teste"]\n[Black "Rival"]\n[SetUp "1"]\n[FEN "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1"]\n[Result "0-1"]\n[TimeControl "600"]\n[Termination "Teste lost on time"]\n\n1.Re3 h6 0-1'
const normal =
  '[Event "Rated Test"]\n[UTCDate "' +
  day +
  '"]\n[UTCTime "13:00:00"]\n[White "Teste"]\n[Black "Rival"]\n[Result "1-0"]\n[TimeControl "600"]\n[WhiteElo "1240"]\n\n1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 1-0'
const fill = async () => {
  await pg.getByLabel('Texto PGN').fill(mate + '\n\n' + normal)
  await click('Importar partidas')
  await wait('.metrics')
  await see('2 processadas')
  await click('Fechar aviso')
}
async function backup() {
  await click('Perfil')
  await click('Backup e dados')
  const promise = pg.waitForEvent('download')
  await click('Exportar backup JSON')
  const path = await (await promise).path()
  await click('Fechar')
  return { path, data: JSON.parse(readFileSync(path)) }
}
try {
  await pg.goto(url)
  await pg.getByLabel('Jogador').fill('Teste')
  await fill()
  await click('Perfil')
  await click('Importar e sincronizar')
  await fill()
  await click('Partidas')
  await wait('.game button')
  assert.equal(await pg.locator('.game:not(.labels)').count(), 2)
  console.log('PGN e reimportação OK')
  await click('Evolução')
  await pg.locator('button.metric').nth(3).click()
  await click('Ver mates perdidos')
  await pg.locator('.game button').first().click()
  await wait('.replay')
  await click('Treinar')
  await wait('.training')
  await pg.locator('[data-square=e1]').click()
  await pg.locator('[data-square=e8]').click()
  await see('Boa solução!')
  await click('Concluir')
  await see('Sessão concluída')
  await pg.reload()
  await wait('nav')
  await click('Treinamento')
  await see('Acertos · 1 de 1')
  console.log('Evidência, replay e treino persistente OK')
  await click('Universo')
  await click('Mapa')
  await wait('.map g g')
  await pg.locator('.map g g circle').first().click({ force: true })
  await wait('aside')
  await pg.locator('aside .primary').click()
  await wait('.games')
  assert.equal(await pg.locator('.game:not(.labels)').count(), 1)
  await click('Favoritar')
  await click('Biblioteca')
  await click('Favoritas')
  await pg.locator('.list .row button').first().click()
  await click('Salvar posição ou nota')
  await pg.locator('dialog textarea').fill('Nota teste <script>ok</script>')
  await click('Salvar')
  await see('Nota teste')
  await pg.evaluate(() => {
    window.gameReads = { single: [], bulk: 0 }
    for (const proto of [IDBObjectStore.prototype, IDBIndex.prototype]) {
      for (const method of ['get', 'getAll', 'getAllRecords', 'openCursor']) {
        const original = proto[method]
        if (!original) continue
        proto[method] = function (...args) {
          if ((this.objectStore ?? this).name === 'games') {
            if (method === 'get') window.gameReads.single.push(String(args[0]))
            else window.gameReads.bulk++
          }
          return original.apply(this, args)
        }
      }
    }
  })
  await click('Analisar')
  await see('Análise concluída')
  await see('Stockfish ·')
  const reads = await pg.evaluate(() => ({
    ids: new Set(window.gameReads.single).size,
    bulk: window.gameReads.bulk,
  }))
  assert.deepEqual(reads, { ids: 1, bulk: 0 })
  console.log('Stockfish · 1 partida lida e nenhuma releitura em lote')
  console.log('Mapa, filtro, favorito, nota e Stockfish WASM OK')
  const { path, data } = await backup()
  assert.equal(data.games.length, 2)
  assert.equal(data.attempts.length, 1)
  assert.ok(data.games.find((g) => g.analysis)?.analysis.points[0].pv.length)
  await click('Perfil')
  await click('Backup e dados')
  pg.on('dialog', (d) => d.accept())
  await pg.locator('input[type=file]').setInputFiles(path)
  await wait('.metrics')
  await click('Biblioteca')
  await click('Notas')
  await see('Nota teste')
  console.log('Backup e restauração OK')
  await pg.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await ctx.setOffline(true)
  await pg.reload()
  await see('Nota teste')
  await click('Universo')
  await wait('.map g g')
  await click('Estatísticas')
  await wait('.detail')
  await ctx.setOffline(false)
  await click('Biblioteca')
  await see('Nota teste')
  console.log('Offline e retorno de rede OK')
  await click('Perfil')
  await click('Outro perfil')
  await click('Explorar demonstração')
  await see('320 processadas')
  await click('Fechar aviso')
  await click('Adversários')
  const input = pg.getByLabel('Nome do adversário')
  assert.equal(await input.inputValue(), '')
  await input.fill('Norte64')
  assert.equal(await pg.locator('.rivals .bars').count(), 0)
  await click('Buscar adversário')
  await wait('.bars')
  assert.ok((await pg.locator('.track').first().boundingBox()).width > 50)
  await pg.locator('.bars button').first().click()
  await see('e4 c5')
  await click('Voltar um lance')
  await input.fill('Nor')
  assert.equal(await pg.locator('.rivals .bars').count(), 0)
  await click('Evolução')
  await pg.getByLabel('Ritmo', { exact: true }).selectOption('Todos os ritmos')
  await pg.getByLabel('Período', { exact: true }).selectOption('all')
  await see('Histórico importado')
  await click('Partidas')
  await pg.locator('.pager').first().getByLabel('Página').selectOption('2')
  await wait('.game button')
  assert.equal(await pg.locator('.game:not(.labels)').count(), 60)
  await pg.locator('.game button').first().click()
  await click('Voltar')
  assert.equal(await pg.locator('.pager').first().getByLabel('Página').inputValue(), '2')
  await click('Evolução')
  await click('Rating')
  await wait('.ratings .pool .plot')
  await click('Adversários')
  assert.equal(await input.inputValue(), '')
  await click('Perfil')
  await click('Abrir Teste')
  await wait('.metrics')
  assert.equal((await backup()).data.games.length, 2)
  assert.deepEqual(errors, [])
  console.log('Adversários e isolamento OK')
  await pg.getByLabel('Período', { exact: true }).selectOption('all')
  await click('Analisar para comparar')
  await pg.locator('.comparison').waitFor({ state: 'hidden', timeout: 12000 })
  const all = (await backup()).data
  assert.ok(all.games.every((g) => g.analysis?.complete))
  console.log('Análise comparável nos dois períodos com Stockfish OK')
} catch (e) {
  console.error(e, pg.url().slice(0, 180), (await pg.locator('body').innerText()).slice(-750))
  await pg.screenshot({ path: '.test/flows-error.png' })
  process.exitCode = 1
} finally {
  await browser.close()
}
