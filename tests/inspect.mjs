import { launch } from './launch.mjs'
import { readdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const root = '.test/capturas'
const dimensions = process.argv.slice(2)
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } })
  writeFileSync('.test/view.html', '<!doctype html><html></html>')
  await page.goto(pathToFileURL('.test/view.html').href)
  for (const size of dimensions.length ? dimensions : ['1366x768', '390x844']) {
    if (!/^\d+x\d+$/.test(size)) throw Error('Resolução inválida')
    const dir = root + '/' + size
    const files = readdirSync(dir)
      .filter((name) => name.endsWith('.png'))
      .sort()
    const columns = size.startsWith('390x') ? 5 : 3
    const images = files
      .map((name) => '<img src="' + pathToFileURL(dir + '/' + name).href + '">')
      .join('')
    await page.setContent(
      '<style>body{margin:0;display:grid;grid-template-columns:repeat(' +
        columns +
        ',1fr);gap:3px;background:#555}img{width:100%}</style>' +
        images,
    )
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
    await page.screenshot({ path: '.test/' + size + '.jpg', fullPage: true, quality: 88 })
  }
} finally {
  await browser.close()
}
