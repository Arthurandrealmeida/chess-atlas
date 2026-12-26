import { useMemo, useState, useRef } from 'react'
import { makeSquare, type Piece } from 'chessops'
import { position, legal } from '../core/chess'
import { sides, type Side } from '../types'
import { Modal } from '../app'
const labels = {
  pawn: 'Peão',
  knight: 'Cavalo',
  bishop: 'Bispo',
  rook: 'Torre',
  queen: 'Dama',
  king: 'Rei',
}
const paths = {
  pawn: 'M18 16a6 6 0 1 1 9 0c6 4 7 10 3 15 5 3 7 6 7 10H8c0-4 2-7 7-10-4-5-3-11 3-15Z',
  rook: 'M8 5h7v5h5V5h5v5h5V5h7v10l-5 4v13l5 4v5H8v-5l5-4V19l-5-4Z',
  knight:
    'M9 36c1-9 12-11 13-20-2 5-6 4-10 7-2 2-4 2-6 0-3-3 6-12 7-14l4-2-1-5 6 5C38 8 40 25 35 36l3 5H7Z',
  bishop: 'M9 35q11 0 9-7C7 22 17 13 21 9a3 3 0 1 1 3 0c4 4 14 13 3 19q-2 7 9 7l4 5q-8 3-17-1-9 4-18 1Z',
  queen: 'M10 29 5 12 15 21 13 8l7 12 3-15 3 15 7-12-2 13 10-9-6 17-2 4 4 6q-14 5-28 0l4-6Z',
  king: 'M11 31C-5 20 9 8 18 17q-2-6 4-7V4h1v6q6 1 4 7c9-9 23 3 7 14l2 7q-12 7-27 0Z',
}
const marks = {
  pawn: '',
  rook: 'M9 15h27M14 19h17M14 32h17M9 36h27',
  knight: 'M9 36h26M14 13l2-1M8 21l1-1',
  bishop: 'M22 15v8m-4-4h8M17 28h11M15 32h15',
  queen: 'M11 29q12-4 23 0M13 33h20M10 38q12-4 26 0',
  king: 'M11 31q12-5 23 0M10 36q12-5 25 0M18 17l5 9 4-9',
}
function PieceArt({ piece: { color, role } }: { piece: Piece }) {
  const fill = color === 'white' ? '#fffdf5' : '#090a0d'
  return (
    <svg
      viewBox="0 0 45 45"
      stroke="#07080a"
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeWidth="1.8"
      fill={fill}
      aria-hidden
    >
      {role === 'king' && <path strokeWidth="3" d="M22.5 2v10M19 5h7" />}
      <path d={paths[role]} />
      {role === 'queen' &&
        [
          [5, 12],
          [13, 8],
          [23, 5],
          [33, 8],
          [41, 12],
        ].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.7" />)}
      <path
        d={marks[role]}
        stroke={color === 'white' ? '#07080a' : '#faf7ee'}
        fill="none"
        strokeWidth="1.45"
      />
    </svg>
  )
}
export function Board({
  fen,
  side = 'white',
  last = '',
  hint = '',
  move,
}: {
  fen: string
  side?: Side
  last?: string
  hint?: string
  move?: (m: string) => void
}) {
  const pos = useMemo(() => position(fen), [fen])
  const moves = useMemo(() => (move ? legal(pos) : []), [pos, !!move])
  const [sel, choose] = useState(''),
    [promotion, promote] = useState<string[]>([]),
    [ghost, drag] = useState<{ x: number; y: number; piece: Piece } | null>(null)
  const source = useRef({ sq: '', x: 0, y: 0 })
  function play(from: string, to: string) {
    const candidates = moves.filter((m) => !!from && m.startsWith(from + to))
    if (candidates.length > 1) promote(candidates)
    else if (candidates.length) move?.(candidates[0])
    else {
      choose(sel === to ? '' : moves.some((m) => m.startsWith(to)) ? to : '')
      return
    }
    choose('')
  }
  const squares = Array.from({ length: 64 }, (_, i) => (side === 'white' ? i ^ 56 : i ^ 7))
  return (
    <div
      className={'board ' + (move ? 'interactive' : '')}
      aria-label={'Tabuleiro · ' + sides[side] + ' embaixo'}
    >
      {squares.map((idx, i) => {
        const sq = makeSquare(idx),
          piece = pos.board.get(idx)
        const valid = sel && moves.some((m) => m.startsWith(sel + sq))
        const props = {
          className:
            ((Math.floor(i / 8) + i) % 2 ? 'blue' : 'cream') +
            (last.includes(sq) ? ' last' : '') +
            (sel === sq || hint === sq ? ' selected' : '') +
            (valid ? ' valid' : ''),
          'aria-label': sq + (piece ? ' ' + labels[piece.role] + ' ' + sides[piece.color] : ''),
        }
        const art = piece && <PieceArt piece={piece} />
        return move ? (
          <button
            type="button"
            key={sq}
            {...props}
            onPointerDown={(e) => {
              source.current = { sq, x: e.clientX, y: e.clientY }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (
                e.buttons &&
                source.current.sq === sq &&
                piece &&
                piece.color === pos.turn &&
                Math.hypot(source.current.x - e.clientX, source.current.y - e.clientY) > 5
              )
                drag({ x: e.clientX, y: e.clientY, piece })
            }}
            onPointerUp={(e) => {
              const to = document.elementFromPoint(e.clientX, e.clientY)?.closest('button')
                ?.dataset.square
              drag(null)
              if (to) play(to === sq ? sel : sq, to)
            }}
            onPointerCancel={() => drag(null)}
            onClick={(e) => {
              if (e.detail === 0) play(sel, sq)
            }}
            data-square={sq}
          >
            {art}
          </button>
        ) : (
          <span key={sq} {...props}>
            {art}
          </span>
        )
      })}
      {ghost && (
        <div className="ghost" style={{ left: ghost.x, top: ghost.y }}>
          <PieceArt piece={ghost.piece} />
        </div>
      )}
      {promotion.length > 0 && (
        <Modal title="Promover peão" close={() => promote([])}>
          {promotion.map((m, i) => (
            <button
              key={m}
              onClick={() => {
                promote([])
                move?.(m)
              }}
            >
              {['Dama', 'Torre', 'Bispo', 'Cavalo'][i]}
            </button>
          ))}
        </Modal>
      )}
    </div>
  )
}
