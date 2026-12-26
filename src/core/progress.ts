export function duration(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  if (ms < 1000) return 'menos de 1 s'
  if (seconds < 60) return seconds + ' s'
  if (seconds < 3600)
    return Math.floor(seconds / 60) + ' min' + (seconds % 60 ? ' ' + (seconds % 60) + ' s' : '')
  return Math.floor(seconds / 3600) + ' h ' + Math.floor((seconds % 3600) / 60) + ' min'
}
export function progress(done: number, total: number, elapsed: number, unit = 'partidas') {
  const fmt = (n: number) => n.toLocaleString('pt-BR')
  if (!total) return 'Calculando total…'
  const percent = Math.floor((100 * done) / total)
  const text = fmt(done) + ' de ' + fmt(total) + ' ' + unit + ' · ' + percent + '%'
  if (done === total) return text
  if (!done || elapsed < 100) return text + ' · Calculando tempo…'
  const remaining = (elapsed * (total - done)) / done
  return (
    text +
    (remaining < 1000 ? ' · Falta menos de 1 s' : ' · Tempo restante estimado em ' + duration(remaining))
  )
}
