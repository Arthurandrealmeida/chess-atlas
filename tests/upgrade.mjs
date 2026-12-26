import { launch, url } from './launch.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
const page = await browser.newPage({ serviceWorkers: 'block' })
page.setDefaultTimeout(10000)
try {
  await page.goto(url + 'cavalo.svg')
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('chess-atlas', 10)
        req.onerror = () => reject(req.error)
        req.onupgradeneeded = () => {
          const db = req.result
          for (const name of ['games', 'profiles', 'notes', 'collections', 'attempts']) {
            const store = db.createObjectStore(name, { keyPath: 'id' })
            if (name === 'profiles') store.add({ id: 'legacy', name: 'Legado' })
            else store.createIndex('profile', 'profile')
            if (name === 'games') {
              store.createIndex('[profile+date]', ['profile', 'date'])
              store.createIndex('[profile+opening]', ['profile', 'opening'])
            }
            if (name === 'notes') {
              store.createIndex('game', 'game')
              store.add({
                id: 'anotacao',
                game: 'a',
                profile: 'legacy',
                ply: 2,
                text: 'Anotação anterior',
                collections: [],
              })
            }
            if (name === 'attempts') store.createIndex('due', 'due')
          }
        }
        req.onsuccess = () => {
          req.result.close()
          localStorage.setItem('profile', 'legacy')
          resolve(true)
        }
      }),
  )
  await page.goto(url)
  await page.locator('.metrics').waitFor()
  const result = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('chess-atlas')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const db = req.result,
            read = db.transaction('notes').objectStore('notes').get('anotacao')
          read.onsuccess = () => {
            resolve([db.objectStoreNames.contains('checkpoints'), read.result.text])
            db.close()
          }
        }
      }),
  )
  assert.deepEqual(result, [true, 'Anotação anterior'])
  console.log('Upgrade do banco v1 com perfil e nota preservados OK')
} finally {
  await browser.close()
}
