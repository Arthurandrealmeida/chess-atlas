import { launch, url } from './launch.mjs'
import { measureMap } from './map-metrics.mjs'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const browser = await launch()
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
const pg = await ctx.newPage()
const errors = []
pg.on('pageerror', (e) => {
  console.error('pageerror', String(e))
  errors.push(e)
})
pg.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 270))
})
pg.setDefaultTimeout(6000)
const btn = (name) => pg.getByRole('button', { name, exact: true })
const click = (name) => btn(name).first().click()
const wait = async (sel) => {
  await pg.locator(sel).first().waitFor()
  await pg.evaluate(() => document.fonts.ready)
}
const route = async (path, sel) => {
  await pg.goto(url + '#' + path)
  await wait(sel)
  await pg.waitForTimeout(110)
  await pg.evaluate(() => scrollTo(0, 0))
}
const shots = async (width, height) => {
  const dir = '.test/capturas/' + width + 'x' + height
  mkdirSync(dir, { recursive: true })
  await pg.setViewportSize({ width, height })
  const shot = async (name) => {
    await pg.waitForTimeout(110)
    const w = await pg.evaluate(() => document.documentElement.scrollWidth)
    assert.ok(w <= width + 1, 'Excesso horizontal em ' + width + ' ' + name)
    await pg.screenshot({ path: dir + '/' + name + '.png', animations: 'disabled' })
  }
  await route('evolucao', '.metrics')
  if (width === 1366) {
    assert.equal(await pg.getByLabel('Ritmo', { exact: true }).inputValue(), 'Todos os ritmos')
    assert.equal(await pg.getByLabel('Período', { exact: true }).inputValue(), 'all')
  }
  await pg.getByLabel('Ritmo', { exact: true }).selectOption('Rápidas')
  await pg.getByLabel('Período', { exact: true }).selectOption('30')
  await shot('01-habilidades')
  await click('Rating')
  await wait('.plot')
  await shot('02-rating')
  await pg.getByLabel('Ritmo', { exact: true }).selectOption('Todos os ritmos')
  await pg.getByLabel('Período', { exact: true }).selectOption('all')
  await wait('.pool')
  await shot('02-ritmos')
  await click('Habilidades')
  await shot('01-historico')
  await pg.getByLabel('Ritmo', { exact: true }).selectOption('Rápidas')
  await pg.getByLabel('Período', { exact: true }).selectOption('30')
  await route('universo', '.map .position-dot')
  await click('Explorar')
  await wait('.branches')
  await shot('03-explorar')
  await click('Mapa')
  await wait('.map g g')
  await shot('03-universo')
  const geometry = await pg.evaluate(measureMap)
  assert.equal(geometry.links, geometry.nodes - 1)
  assert.ok(geometry.labels > 0)
  assert.equal(geometry.overlap, 0)
  assert.equal(geometry.uncolored, 0)
  assert.equal(geometry.labelOverlap, 0)
  assert.equal(geometry.labelNodes, 0)
  assert.equal(geometry.labelLines, 0)
  if (width === 1366) {
    const dots = pg.locator('.map .position-dot')
    const frames = () => dots.evaluateAll((ns) => ns.map((n) => n.getAttribute('transform')))
    const overview = await frames()
    const camera = () => pg.locator('.map > g').first().getAttribute('transform')
    await dots.nth(1).locator('.dot').hover()
    await wait('.map-tip')
    await wait('.limb[stroke="#87EFCA"]')
    for (let i = 0; i < 3; i++) await pg.getByTitle('Ampliar', { exact: true }).click()
    await pg.waitForFunction((n) => +document.querySelector('.map').dataset.total > n, overview.length)
    const total = Number(await pg.locator('.map').getAttribute('data-total'))
    assert.ok((await dots.count()) < total)
    assert.equal((await frames())[0], overview[0])
    const svg = pg.locator('.map')
    const box = await svg.boundingBox()
    await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 29)
    await pg.mouse.down()
    await pg.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 - 13, { steps: 5 })
    await pg.mouse.up()
    const panned = await camera()
    await dots.first().locator('.dot').click()
    await wait('aside')
    await wait('.map circle[stroke="#8CF2CC"]')
    await click('Fechar posição')
    assert.equal(await camera(), panned)
    await pg.getByTitle('Centralizar', { exact: true }).click()
    await pg.waitForFunction(
      (n) =>
        +document.querySelector('.map').dataset.total === n &&
        document.querySelectorAll('.map .position-dot').length === n,
      overview.length,
    )
    assert.deepEqual(await frames(), overview)
    await click('Filtros do mapa')
    await pg.getByLabel('Mostrar todas as transposições').check()
    await click('Ver mapa')
    assert.match(pg.url(), /trans=1/)
    await click('Filtros do mapa')
    await pg.getByLabel('Mostrar todas as transposições').uncheck()
    await click('Ver mapa')
    assert.equal(await pg.locator('.map .alternate').count(), 0)
  }
  await pg
    .locator('.map .position-dot[aria-label*="Siciliana"]')
    .first()
    .locator('circle')
    .last()
    .click({ force: true })
  await wait('aside')
  await shot('09-posicao')
  await pg.locator('aside .primary').click()
  await wait('.game button')
  await shot('10-filtro')
  await pg.locator('.game button').first().click()
  await wait('.replay')
  await shot('11-replay')
  await route('partidas', '.game button')
  await shot('04-partidas')
  await route('estatisticas?metric=0', '.plot')
  await shot('05-estatisticas')
  await route('treinamento', '.training')
  await shot('06-treinamento')
  await route('adversarios', '.rivalSearch')
  await shot('07-busca')
  await pg.getByLabel('Nome do adversário').fill('Norte64')
  await click('Buscar adversário')
  await wait('.rivals .bars')
  await shot('07-adversarios')
  await route('biblioteca', '.shelf')
  await pg.evaluate(() => Promise.all([...document.images].map((i) => i.decode())))
  await shot('08-biblioteca')
  console.log('15 vistas', width, height)
}
try {
  await pg.goto(url)
  await wait('.welcome')
  mkdirSync('.test/capturas', { recursive: true })
  await pg.screenshot({ path: '.test/capturas/entrada.png' })
  await click('Explorar demonstração')
  await wait('.metrics')
  await pg.waitForFunction(() => document.body.innerText.includes('320 processadas'))
  await pg.getByLabel('Fechar aviso').click()
  console.log('Demonstração OK')
  if (process.argv.includes('shots')) {
    for (const size of [
      [1366, 768],
      [390, 844],
      [1672, 941],
      [1440, 900],
      [1920, 1080],
      [1024, 768],
    ])
      await shots(...size)
  } else {
    await shots(1366, 768)
    await shots(390, 844)
  }
  assert.equal(errors.length, 0)
} catch (e) {
  console.error(e, pg.url(), (await pg.locator('body').innerText()).slice(0, 450))
  await pg.screenshot({ path: '.test/failure.png' })
  process.exitCode = 1
} finally {
  await browser.close()
}
