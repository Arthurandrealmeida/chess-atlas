import { measureMap } from './map-metrics.mjs'
import { launch, url } from './launch.mjs'
import { demo } from '../src/core/demo.ts'
import { writeFileSync } from 'node:fs'
const browser = await launch()
const runs = []
try {
  for (const n of [1000, 10000]) {
    const file = Buffer.from(
      demo(n)
        .map((e) => e.pgn)
        .join('\n\n'),
    )
    const pg = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    pg.setDefaultTimeout(90000)
    await pg.goto(url)
    await pg.getByLabel('Jogador').fill('Atlas')
    await pg
      .locator('input[accept=".pgn,.txt"]')
      .setInputFiles({ name: 'atlas.pgn', mimeType: 'text/plain', buffer: file })
    const start = performance.now()
    await pg.getByRole('button', { name: 'Importar partidas', exact: true }).click()
    await pg.locator('.metrics').waitFor()
    const first = performance.now()
    await pg.waitForFunction((n) => document.body.innerText.includes(n + ' processadas'), n, {
      timeout: 90000,
    })
    const done = performance.now()
    await pg.reload()
    await pg.locator('.metrics').waitFor()
    const reload = performance.now()
    await pg.getByRole('button', { name: 'Universo' }).click()
    await pg.locator('.map .position-dot').first().waitFor()
    const direct = performance.now()
    await pg.getByRole('button', { name: 'Explorar', exact: true }).click()
    await pg.locator('.branches').waitFor()
    const guide = performance.now()
    await pg.getByRole('button', { name: 'Mapa', exact: true }).click()
    await pg.locator('.map g g').first().waitFor()
    const map = performance.now()
    const geometry = await pg.evaluate(measureMap)
    const zoom = await pg.evaluate(async () => {
      const svg = document.querySelector('.map')
      const times = []
      for (let i = 0; i < 70; i++) {
        const time = performance.now()
        svg.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: i % 10 < 5 ? -10 : 10 }))
        await new Promise((r) => requestAnimationFrame(r))
        times.push(performance.now() - time)
      }
      const heap = performance.memory?.usedJSHeapSize
      return {
        meanFrameMs: Math.round((times.reduce((a, b) => a + b) / times.length) * 100) / 100,
        slowFrameMs: Math.round(Math.max(...times)),
        heapMB: heap ? Math.round(heap / 1048576) : null,
      }
    })
    await pg.getByTitle('Centralizar', { exact: true }).click()
    for (let i = 0; i < 7; i++) await pg.getByTitle('Ampliar', { exact: true }).click()
    await pg.waitForFunction(() => +document.querySelector('.map').dataset.total > 400)
    await pg.waitForTimeout(350)
    const layer = await pg.locator('.map').evaluate((el) => ({
      zoomVisible: el.querySelectorAll('.position-dot').length,
      zoomTotal: +el.dataset.total,
    }))
    const row = {
      ...layer,
      n,
      bytes: file.length,
      firstMs: Math.round(first - start),
      doneMs: Math.round(done - start),
      reloadMs: Math.round(reload - done),
      directMapMs: Math.round(direct - reload),
      guideMs: Math.round(guide - direct),
      mapMs: Math.round(map - guide),
      ...zoom,
      geometry,
    }
    console.log(row)
    runs.push(row)
    await pg.close()
  }
  writeFileSync('docs/brave.json', JSON.stringify(runs, null, 2))
} finally {
  await browser.close()
}
