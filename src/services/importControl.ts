import type { Profile } from '../types'

export type Progress = (message: string) => void
export type Control = { readonly paused: boolean; signal: AbortSignal; now?: () => number }
type Task = (control: Control, show: Progress, first: () => void) => Promise<number>
export type Start = (profile: Profile, task: Task, stay?: boolean) => void

export function waitFor(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const cancel = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, ms)
    signal.addEventListener('abort', cancel, { once: true })
  })
}

export async function running(control: Control) {
  while (control.paused) await waitFor(150, control.signal)
  control.signal.throwIfAborted()
}
