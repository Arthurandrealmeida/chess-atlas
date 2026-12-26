import { key, type Step } from '../types'

// Sorted (fingerprint, ply) pairs. Each game keeps all visits, including repetitions.
// A fingerprint is only a search hint. Equality always uses the four FEN fields.
const indexes = new WeakMap<Step[], Uint32Array>()
export function fingerprint(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export function positionIndex(steps: Step[]) {
  const known = indexes.get(steps)
  if (known) return known
  const entries = steps
    .map((s, i) => ({ code: fingerprint(key(s.fen)), i }))
    .sort((a, b) => a.code - b.code || a.i - b.i)
  const out = new Uint32Array(entries.length * 2)
  entries.forEach(({ code, i }, j) => {
    out[2 * j] = code
    out[2 * j + 1] = i
  })
  indexes.set(steps, out)
  return out
}
export function attachIndex(steps: Step[], index: Uint32Array) {
  if (index.length === steps.length * 2) indexes.set(steps, index)
}
export function visits(steps: Step[], code: number, node: string, hit: (ply: number) => void) {
  const pairs = positionIndex(steps)
  let lo = 0,
    hi = pairs.length / 2
  while (lo < hi) {
    const m = (lo + hi) >>> 1
    if (pairs[2 * m] < code) lo = m + 1
    else hi = m
  }
  for (let j = lo * 2; j < pairs.length && pairs[j] === code; j += 2) {
    const i = pairs[j + 1]
    if (key(steps[i].fen) === node) hit(i)
  }
}
