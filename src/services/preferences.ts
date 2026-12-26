import type { Params } from '../routing'

type StorageArea = 'localStorage' | 'sessionStorage'

// Only UI preferences are optional. Errors saving games in IndexedDB must reach the user.
function readPreference(area: StorageArea, key: string): unknown {
  try {
    return JSON.parse(window[area].getItem(key) ?? 'null')
  } catch {
    return null
  }
}

export function savePreference(area: StorageArea, key: string, value: unknown) {
  try {
    window[area].setItem(key, JSON.stringify(value))
  } catch {
    // Continue with the in-memory selection when browser storage is unavailable.
  }
}

export function readParams(key: string): Params {
  const value = readPreference('sessionStorage', key)
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.values(value).every((item) => typeof item === 'string') ? (value as Params) : {}
}

export function readFilters(profile: string): string[] {
  const value = readPreference('localStorage', 'filters-v2-' + profile)
  return Array.isArray(value) && value.length === 2 && value.every((item) => typeof item === 'string')
    ? value
    : []
}

export function readCamera(profile: string): number[] {
  const value = readPreference('sessionStorage', profile + 'cam2')
  return Array.isArray(value) &&
    value.length === 3 &&
    value.every(Number.isFinite) &&
    value[2] >= 0.45 &&
    value[2] <= 8
    ? value
    : [0, 0, 1]
}

export function readMapTime() {
  const value = readPreference('sessionStorage', 'atlas-map-mean')
  return typeof value === 'number' && value > 0 && Number.isFinite(value) ? value : 0
}

// Profile IDs predate JSON preferences and are stored as plain strings.
export function readProfileId() {
  try {
    return localStorage.getItem('profile') || ''
  } catch {
    return ''
  }
}

export function saveProfileId(id: string) {
  try {
    localStorage.setItem('profile', id)
  } catch {
    // The selected profile remains available until the next reload.
  }
}
