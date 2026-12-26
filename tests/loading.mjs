import { launch, url } from './launch.mjs'
import { demo } from '../src/core/demo.ts'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  await pg.addInitScript(() => {
    window.progressLog = []
    new MutationObserver(() => {
      const s = Array.from(document.querySelectorAll('[role=status]'))
        .filter((n) => n.querySelector('.atlas-spinner'))
        .map((n) => n.textContent)
        .join(' ')
      if (s && s !== window.progressLog.at(-1)) window.progressLog.push(s)
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
  await pg.goto(url)
  await pg.getByLabel('Jogador').fill('Atlas')
  await pg.locator('input[accept=".pgn,.txt"]').setInputFiles({
    name: 'atlas.pgn',
    mimeType: 'text/plain',
    buffer: Buffer.from(
      demo(10000)
        .map((x) => x.pgn)
        .join('\n\n'),
    ),
  })
  await pg.getByRole('button', { name: 'Importar partidas', exact: true }).click()
  await pg.waitForFunction(() => document.body.innerText.includes('10000 processadas'))
  const log = () => pg.evaluate(() => window.progressLog)
  const during = await log()
  console.log('Importação', during.slice(-3))
  assert.ok(during.some((x) => x.includes('10.000 partidas') && x.includes('%')))
  const time = Date.now()
  await pg.reload()
  await pg.locator('.metrics').waitFor()
  const history = await log()
  console.log('Recarga', Date.now() - time, 'ms', history.slice(-2))
  assert.ok(history.some((x) => x.includes('Carregando histórico') && x.includes('10.000 partidas')))
  const open = async () => {
    await pg.getByRole('button', { name: 'Universo', exact: true }).click()
    await pg.locator('.map .position-dot').first().waitFor()
    await pg.locator('.atlas-spinner').waitFor({ state: 'hidden' })
  }
  await open()
  for (let repeat = 0; repeat < 3; repeat++) {
    await pg.getByRole('button', { name: 'Partidas', exact: true }).click()
    await pg.getByRole('heading', { name: 'Minhas partidas' }).waitFor()
    await open()
  }
  const maps = (await log()).filter((x) => x.includes('Carregando mapa'))
  console.log('Mapa', maps.slice(0, 2), maps.slice(-2))
  assert.ok(maps.some((x) => x.includes('Tempo médio')))
  assert.ok(maps.some((x) => x.includes('Organizando os ramos')))
} finally {
  await browser.close()
}
