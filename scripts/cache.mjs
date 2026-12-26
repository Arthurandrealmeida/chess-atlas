import { readdirSync, writeFileSync, readFileSync } from 'node:fs'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => (f.parentPath + '/' + f.name).replaceAll('\\', '/').replace(/^dist/, ''))
  .sort()

const source = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')
const manifest = { version: 'atlas-' + Date.now(), files }
writeFileSync('dist/sw.js', 'self.atlas = ' + JSON.stringify(manifest) + ';\n' + source)
