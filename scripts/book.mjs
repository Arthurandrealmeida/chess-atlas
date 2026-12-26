import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chessops/chess'
import { parseSan } from 'chessops/san'
import { makeFen } from 'chessops/fen'
const book = {}
for (const f of 'abcde') {
  for (const line of readFileSync('.test/' + f + '.tsv', 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)) {
    const [eco, title, raw] = line.split('\t')
    const pos = Chess.default(),
      moves = raw
        .replace(/\d+\.+/g, '')
        .trim()
        .split(/\s+/)
    for (const san of moves) {
      const m = parseSan(pos, san)
      if (!m) throw Error(line)
      pos.play(m)
    }
    book[makeFen(pos.toSetup(), { epd: true })] = [eco, title, moves.join(' ')]
  }
}
writeFileSync('src/core/book.json', JSON.stringify(book))
console.log(Object.keys(book).length, 'posições')
