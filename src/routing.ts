import { useEffect, useState } from 'react'
import { readParams, savePreference } from './services/preferences'

export const pageLabels = {
  evolucao: 'Evolução',
  universo: 'Universo',
  partidas: 'Partidas',
  estatisticas: 'Estatísticas',
  treinamento: 'Treinamento',
  adversarios: 'Adversários',
  biblioteca: 'Biblioteca',
}
type Section = keyof typeof pageLabels
export const sections = Object.keys(pageLabels) as Section[]
export type Page = Section | 'replay'
export type Params = Record<string, string>

export function parseRoute(hash: string) {
  const [name, query] = hash.slice(1).split('?')
  const page: Page = name === 'replay' || Object.hasOwn(pageLabels, name) ? (name as Page) : 'evolucao'
  return { page, params: Object.fromEntries(new URLSearchParams(query)) }
}

export function useRoute(profile: string) {
  const [hash, update] = useState(location.hash)
  useEffect(() => {
    const restore = () => {
      update(location.hash)
      const y = history.state?.y
      if (Number.isFinite(y)) requestAnimationFrame(() => window.scrollTo(0, y))
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const { page, params } = parseRoute(hash)
  function go(target: Page, values?: Params, replace = false) {
    const key = profile + target
    const saved = values ?? (target === 'adversarios' ? {} : readParams(key))
    const query = new URLSearchParams(saved).toString()
    const url = '#' + target + (query ? '?' + query : '')
    if (target !== 'replay') savePreference('sessionStorage', key, saved)
    if (replace) history.replaceState(history.state, '', url)
    else {
      history.replaceState({ ...history.state, y: scrollY }, '')
      history.pushState({ atlas: profile }, '', url)
      window.scrollTo(0, 0)
    }
    update(location.hash)
  }
  function back(fallback: Page = 'partidas') {
    if (history.state?.atlas === profile) history.back()
    else go(fallback, {})
  }
  return { params, page, go, back, set: (values: Params) => go(page, { ...params, ...values }, true) }
}
