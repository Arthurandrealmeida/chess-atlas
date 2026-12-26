type Opening = [eco: string, title: string, moves: string]

// The page and both workers reuse one versioned asset, including offline.
// Node runs the same parser directly for tests and data generation.
async function loadBook(): Promise<Record<string, Opening>> {
  const url = new URL('./book.json', import.meta.url)
  if (url.protocol === 'file:') {
    return (await import(/* @vite-ignore */ url.href, { with: { type: 'json' } })).default
  }
  const response = await fetch(url)
  if (!response.ok) throw Error('Não foi possível carregar o catálogo de aberturas.')
  return response.json()
}

export const book = await loadBook()
