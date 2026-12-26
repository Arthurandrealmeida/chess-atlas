import { launch } from '../tests/launch.mjs'
import { readFileSync } from 'node:fs'
const browser = await launch()
const page = await browser.newPage()
for (const size of [192, 512]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    '<body style="margin:0;background:#101319;display:grid;place-items:center"><div style="width:60%">' +
      readFileSync('public/cavalo.svg', 'utf8').replace('#f6f6f6', '#88eac1') +
      '</div></body>',
  )
  await page.screenshot({ path: 'public/icon-' + size + '.png' })
}
await browser.close()
