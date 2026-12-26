import { useState } from 'react'
import { Plus, Pencil, ArrowLeft, Trash, ArrowUp, Download } from 'lucide-react'
import { Header, useApp, Tabs, Modal, SearchBox, Empty, Select } from '../app'
import { count, dateText, fold, key, noteId, type Collection, type Game } from '../types'
import { db, saveNote } from '../services/db'
import { download, exportPgn } from '../services/export'
import { line } from '../core/chess'
import { Star } from './Games'
function Cover({ n }: { n: number }) {
  return (
    <span
      className="cover"
      style={{ backgroundPosition: (n % 2 ? '100%' : '0%') + ' ' + (n >= 2 ? '100%' : '0%') }}
    />
  )
}
function CollectionForm({ old, close }: { old?: Collection; close: () => void }) {
  const { p, collections } = useApp()
  const [name, title] = useState(old?.name || ''),
    [n, pick] = useState(old?.cover ?? collections.length % 4)
  return (
    <Modal title={old ? 'Editar coleção' : 'Nova coleção'} close={close}>
      <label>
        Nome
        <input maxLength={80} value={name} onChange={(e) => title(e.target.value)} />
      </label>
      <div className="covers">
        {['Cavalo', 'Torre', 'Dama e bispo', 'Rei'].map((x, i) => (
          <button key={x} aria-label={x} aria-pressed={n === i} onClick={() => pick(i)}>
            <Cover n={i} />
          </button>
        ))}
      </div>
      <button
        className="primary"
        disabled={!name.trim()}
        onClick={async () => {
          await db.collections.put({
            profile: p.id,
            order: Date.now(),
            id: crypto.randomUUID(),
            ...old,
            name: name.trim(),
            cover: n,
          })
          close()
        }}
      >
        Salvar coleção
      </button>
    </Modal>
  )
}
const toggle = (arr: string[], id: string) =>
  arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]
export function Editor({
  g,
  ply,
  close,
  variation = '',
}: {
  g: Game
  ply: number
  close: () => void
  variation?: string
}) {
  const { collections, notes, games } = useApp(),
    old = notes.find((n) => n.id === noteId(g, ply))
  const [text, write] = useState(old?.text || ''),
    [tags, tag] = useState(old?.tags || ''),
    [selected, pick] = useState(old?.collections || []),
    [moves, edit] = useState(variation || old?.variation || ''),
    [links, link] = useState(old?.links || []),
    [create, add] = useState(false)
  const save = async () => {
    let v = ''
    try {
      if (moves.trim()) v = line(g.steps[Math.max(0, ply)].fen, moves.trim().split(/\s+/)).sans.join(' ')
    } catch {
      return alert('Confira os lances da variante. Use notação SAN sem números.')
    }
    await db.transaction('rw', db.notes, async () => {
      await saveNote(g, ply, { text, tags, variation: v, links, collections: selected })
      for (const id of new Set([...links, ...(old?.links ?? [])])) {
        const other = games.find((x) => x.id === id)
        if (!other) continue
        const current = (await db.notes.get(noteId(other)))?.links?.filter((x) => x !== g.id) ?? []
        await saveNote(other, -1, { links: links.includes(id) ? [...current, g.id] : current })
      }
    })
    close()
  }
  return (
    <Modal title={ply < 0 ? 'Salvar partida' : 'Salvar posição'} close={close}>
      <label>
        Nota
        <textarea maxLength={5000} value={text} onChange={(e) => write(e.target.value)} />
      </label>
      <input placeholder="Tags" aria-label="Tags" value={tags} onChange={(e) => tag(e.target.value)} />
      {ply >= 0 && (
        <input
          aria-label="Variante"
          placeholder="Variante em SAN, sem números"
          value={moves}
          onChange={(e) => edit(e.target.value)}
        />
      )}
      {collections.map((c) => (
        <label key={c.id} className="check">
          <input
            type="checkbox"
            checked={selected.includes(c.id)}
            onChange={() => pick(toggle(selected, c.id))}
          />
          {c.name}
        </label>
      ))}
      <button className="link" onClick={() => add(true)}>
        + Nova coleção
      </button>
      <Select
        label="Vincular partida"
        value=""
        items={[
          ['', 'Vincular partida'],
          ...games
            .filter((x) => x !== g)
            .map(
              (x) =>
                [
                  x.id,
                  (links.includes(x.id) ? '✓ ' : '') + x.opponent + ' · ' + dateText(x.date, true),
                ] as [string, string],
            ),
        ]}
        onChange={(x) => link(toggle(links, x))}
      />
      <button className="primary" onClick={save}>
        Salvar
      </button>
      {create && <CollectionForm close={() => add(false)} />}
    </Modal>
  )
}
export default function Library() {
  const { collections, notes, games, go, set, params: q } = useApp()
  const [form, edit] = useState<Collection | null>(),
    [undo, remember] = useState<() => Promise<void>>()
  const list = [...collections].sort((a, b) => a.order - b.order)
  const c = list.find((c) => c.id === q.collection),
    tab = +q.tab || 0
  const selected = notes.filter((n) =>
    c ? n.collections.includes(c.id) : tab === 1 ? n.star : n.text || n.tags || n.variation,
  )
  const map = new Map(games.map((g) => [g.id, g]))
  const selectedIds = new Set(selected.map((note) => note.game))
  const gs = games.filter((game) => selectedIds.has(game.id))
  const remove = async () => {
    if (!c || !confirm('Excluir a coleção ' + c.name + '? As partidas serão preservadas.')) return
    const removed = notes.filter((n) => n.collections.includes(c.id))
    await db.transaction('rw', [db.collections, db.notes], async () => {
      await db.collections.delete(c.id)
      await db.notes.bulkPut(
        removed.map((n) => ({ ...n, collections: n.collections.filter((id) => id !== c.id) })),
      )
    })
    remember(() => async () => {
      await db.collections.put(c)
      for (const n of removed)
        await db.notes
          .where('id')
          .equals(n.id)
          .modify((x) => {
            x.collections.push(c.id)
          })
      remember(undefined)
    })
    set({ collection: '' })
  }
  return (
    <>
      <Header />
      {c && (
        <button className="link" onClick={() => set({ collection: '' })}>
          <ArrowLeft /> Coleções
        </button>
      )}
      <div className="row wrap libtitle">
        <h1>{c?.name || 'Minha biblioteca'}</h1>
        {!c ? (
          <button className="outline" onClick={() => edit(null)}>
            <Plus /> Nova coleção
          </button>
        ) : (
          <div className="tools">
            <button aria-label="Editar" onClick={() => edit(c)}>
              <Pencil />
            </button>
            <button aria-label="Excluir" onClick={remove}>
              <Trash />
            </button>
            {!!gs.length && (
              <>
                <button
                  aria-label="Exportar PGN"
                  onClick={() => download('colecao.pgn', exportPgn(gs, notes))}
                >
                  <Download />
                </button>
                <button className="link" onClick={() => go('treinamento', { collection: c.id })}>
                  Treinar coleção
                </button>
              </>
            )}
          </div>
        )}
      </div>
      {!c && (
        <Tabs
          names={['Coleções', 'Favoritas', 'Notas']}
          value={tab}
          change={(i) => set({ tab: String(i), search: '' })}
        />
      )}
      {undo && (
        <button className="link" onClick={undo}>
          Desfazer exclusão
        </button>
      )}
      {!c && !tab ? (
        <div className="shelves">
          {list.map((item, i) => (
            <div key={item.id}>
              <button className="shelf" onClick={() => set({ collection: item.id })}>
                <Cover n={item.cover} />
                {item.name}
                <small>
                  {count(
                    new Set(notes.filter((n) => n.collections.includes(item.id)).map((n) => n.game))
                      .size,
                  )}
                </small>
              </button>
              {i > 0 && (
                <button
                  className="order"
                  aria-label="Mover para antes"
                  onClick={() =>
                    db.collections.bulkPut([
                      { ...item, order: list[i - 1].order },
                      { ...list[i - 1], order: item.order },
                    ])
                  }
                >
                  <ArrowUp />
                </button>
              )}
            </div>
          ))}
          {!list.length && <Empty>Crie uma coleção e salve partidas pelo replay.</Empty>}
        </div>
      ) : (
        <>
          <SearchBox
            value={q.search || ''}
            change={(search) => set({ search })}
            hint="Buscar notas, tags ou adversários"
          />
          <div className="list">
            {selected.map((n) => {
              const g = map.get(n.game)
              if (
                !g ||
                !fold([g.opponent, n.text, n.tags, n.variation, g.opening].join(' ')).includes(
                  fold(q.search || ''),
                )
              )
                return null
              const i = Math.max(0, n.ply)
              return (
                <div className="row" key={n.id}>
                  <button onClick={() => go('replay', { id: g.id, ply: String(i) })}>
                    <span>
                      {g.opponent} · {dateText(g.date)} ·{' '}
                      {n.ply < 0 ? 'Partida' : g.steps[i].san || 'Início'}
                      <small>
                        {n.text} {n.tags} {n.variation}
                      </small>
                    </span>
                  </button>
                  <div className="tools">
                    <button
                      aria-label="Ver posição"
                      onClick={() =>
                        go('universo', { node: key(g.steps[i].fen), ref: g.id, color: g.side })
                      }
                    >
                      Universo
                    </button>
                    <Star g={g} i={n.ply} />
                  </div>
                </div>
              )
            })}
          </div>
          {!selected.length && <Empty>Salve uma partida ou posição no replay.</Empty>}
        </>
      )}
      {form !== undefined && <CollectionForm old={form ?? undefined} close={() => edit(undefined)} />}
    </>
  )
}
