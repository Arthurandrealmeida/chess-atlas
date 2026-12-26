import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { url } from './launch.mjs'
import assert from 'node:assert/strict'
const exe =
  process.env.BRAVE_PATH || 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'
const browser = await chromium.launchPersistentContext('', {
  headless: true,
  executablePath: existsSync(exe) ? exe : undefined,
  viewport: { width: 1320, height: 1380 },
})
try {
  const pg = await browser.newPage()
  await pg.goto(url)
  await pg.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  const cdp = await pg.context().newCDPSession(pg)
  await cdp.send('Page.enable')
  const result = await cdp.send('Page.getInstallabilityErrors')
  console.log('Instalação PWA no Chromium', JSON.stringify(result))
  assert.equal(result.installabilityErrors.length, 0)
  const assets = await pg.evaluate(async () => {
    const keys = await caches.keys()
    const cache = await caches.open(keys.find((k) => k.startsWith('atlas-')))
    return (await cache.keys()).map((r) => new URL(r.url).pathname)
  })
  assert.ok(assets.includes('/index.html') && assets.includes('/engine/stockfish-19-lite-single.wasm'))
  assert.equal(assets.filter((path) => /^\/assets\/book-.*\.json$/.test(path)).length, 1)
  console.log('Cache offline', assets.length, 'arquivos')
  await browser.setOffline(true)
  await pg.reload()
  await pg.locator('.welcome').waitFor()
  await pg.getByRole('button', { name: 'Explorar demonstração' }).click()
  await pg.locator('.metrics').waitFor()
  await pg.getByRole('button', { name: 'Universo', exact: true }).click()
  await pg.locator('.map .position-dot').first().waitFor()
  console.log('Importação e mapa offline OK')
} finally {
  await browser.close()
}
