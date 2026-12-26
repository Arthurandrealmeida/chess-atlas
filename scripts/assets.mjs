import { mkdirSync, copyFileSync } from 'node:fs'
for (const folder of ['engine', 'font']) mkdirSync('public/' + folder, { recursive: true })
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm', 'Copying.txt'])
  copyFileSync('node_modules/stockfish/' + (f.endsWith('txt') ? '' : 'bin/') + f, 'public/engine/' + f)
copyFileSync(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  'public/font/inter.woff2',
)
