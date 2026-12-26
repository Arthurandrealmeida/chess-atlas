import { expect, it } from 'vitest'
import { progress, duration } from '../src/core/progress'
it('estima pela média das partidas processadas sem antecipar 100%', () => {
  expect(progress(200, 1000, 3000)).toBe('200 de 1.000 partidas · 20% · Tempo restante estimado em 12 s')
  expect(progress(9999, 10000, 2000)).toContain('99% · Falta menos de 1 s')
  expect(progress(100, 100, 1200)).toBe('100 de 100 partidas · 100%')
})
it('aguarda medições suficientes e formata durações longas', () => {
  expect(progress(0, 10, 2000)).toContain('Calculando tempo')
  expect(progress(0, 0, 0)).toContain('Calculando total')
  expect(duration(121000)).toBe('2 min 1 s')
  expect(duration(3900000)).toBe('1 h 5 min')
})
