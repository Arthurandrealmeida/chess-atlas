import { useEffect, useRef, useState } from 'react'
import type { Start } from './importControl'

function createRun() {
  const controller = new AbortController()
  let pausedAt: number | undefined
  let idle = 0
  return {
    signal: controller.signal,
    cancel: () => controller.abort(),
    get paused() {
      return pausedAt !== undefined
    },
    now: () => (pausedAt ?? performance.now()) - idle,
    toggle() {
      if (pausedAt === undefined) pausedAt = performance.now()
      else {
        idle += performance.now() - pausedAt
        pausedAt = undefined
      }
    },
  }
}

export function useImport(profileId: string, choose: (id: string) => void) {
  const current = useRef<ReturnType<typeof createRun> | null>(null)
  const timeout = useRef<number | undefined>(undefined)
  const [message, report] = useState('')
  const [active, setActive] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const onFailure = (event: PromiseRejectionEvent) => {
      window.clearTimeout(timeout.current)
      report(String(event.reason) + ' · Verifique o armazenamento e faça um backup.')
    }
    window.addEventListener('unhandledrejection', onFailure)
    return () => {
      window.removeEventListener('unhandledrejection', onFailure)
      window.clearTimeout(timeout.current)
      current.current?.cancel()
    }
  }, [])

  function toggle() {
    const run = current.current
    if (!run) return
    run.toggle()
    setPaused(run.paused)
  }

  function dismiss() {
    if (current.current) current.current.cancel()
    else report('')
  }

  const start: Start = async (profile, task, stay) => {
    if (current.current) return
    window.clearTimeout(timeout.current)
    const run = createRun()
    current.current = run
    setActive(true)
    report('Preparando partidas…')
    let opened = false
    function openOnce() {
      if (opened || stay || run.signal.aborted) return
      opened = true
      if (profileId !== profile.id) choose(profile.id)
      else location.hash = 'evolucao'
    }
    try {
      const processed = await task(run, report, openOnce)
      run.signal.throwIfAborted()
      if (!processed) {
        report('Sem partidas para importar')
        return
      }
      openOnce()
      report('Importação concluída · ' + processed + ' processadas')
      timeout.current = window.setTimeout(() => report(''), 3000)
    } catch (error) {
      report(
        run.signal.aborted
          ? 'Importação cancelada. Lotes já gravados foram preservados.'
          : String(error),
      )
    } finally {
      current.current = null
      setPaused(false)
      setActive(false)
    }
  }
  return { start, info: paused ? 'Pausado · ' + message : message, active, paused, toggle, dismiss }
}
