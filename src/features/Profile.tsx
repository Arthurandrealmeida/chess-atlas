import { useRef, useState, type ReactNode } from 'react'
import { useApp, Modal, Select } from '../app'
import { db, erase, clearAnalyses } from '../services/db'
import { ingest } from '../services/import'
import { sync } from '../services/sync'
import type { Start } from '../services/importControl'
import { download, csv, exportPgn } from '../services/export'
import { validateBackup, restore } from '../services/backup'
import { plans } from '../core/engine'
import { count, type Game, type Profile, type Side } from '../types'
import { Upload, ArrowRight, CloudDownload } from 'lucide-react'
export function Restore({ choose }: { choose: (s: string) => void }) {
  return (
    <label className="file link">
      Restaurar backup
      <input
        type="file"
        accept=".json"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          try {
            if (file.size > 256e6) throw Error('Backup maior que 256 MB')
            const b = await validateBackup(await file.text())
            const exists = await db.profiles.get(b.p.id)
            if (
              confirm(
                b.p.name +
                  ' · ' +
                  count(b.games.length) +
                  ' · ' +
                  b.notes.length +
                  ' registros · ' +
                  b.attempts.length +
                  ' exercícios. ' +
                  (exists ? 'Substituir este perfil e suas notas?' : 'Restaurar?'),
              )
            ) {
              await restore(b)
              choose(b.p.id)
            }
          } catch (err) {
            alert(String(err))
          }
        }}
      />
    </label>
  )
}
export function Importer({
  start,
  initial,
  rival,
  attach,
  profiles,
  choose,
  children,
}: {
  start: Start
  rival?: string
  initial?: Profile
  attach?: Game
  profiles: Profile[]
  choose: (s: string) => void
  children?: ReactNode
}) {
  const [api, mode] = useState(!!rival),
    [name, setName] = useState(initial?.name ?? rival ?? ''),
    [force, color] = useState(''),
    [text, setText] = useState(''),
    [month, setMonth] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const input = useRef<HTMLInputElement>(null)
  function filesIn(list: File[]) {
    if (list.reduce((n, x) => n + x.size, 0) > 32e6) return alert('Importe até 32 MB por vez.')
    setFiles(list)
    void list[0]
      ?.slice(0, 10000)
      .text()
      .then((t) => {
        if (!name) {
          const counts = new Map<string, number>()
          for (const m of t.matchAll(/\[(?:White|Black) "([^"]+)"/g))
            counts.set(m[1], (counts.get(m[1]) ?? 0) + 1)
          const sorted = [...counts].sort((a, b) => b[1] - a[1])
          if (sorted.length > 1 && sorted[0][1] > sorted[1][1]) setName(sorted[0][0])
        }
      })
  }
  function submit() {
    const user = name.trim()
    if (!user) return
    if (attach && files.length + (text.trim() ? 1 : 0) !== 1)
      return alert('Selecione um único arquivo ou cole um PGN.')
    const p = initial ??
      profiles.find((x) => !x.demo && x.name.toLowerCase() === user.toLowerCase()) ?? {
        name: user,
        id: crypto.randomUUID(),
      }
    start(
      p,
      async (c, show, first) => {
        if (api) return sync(p, c, show, first, month.replace('-', '/'))
        let n = 0
        const parts = [...files, ...(text.trim() ? [new File([text], 'partidas.pgn')] : [])]
        for (const file of parts)
          n += await ingest(
            { profile: p, force: (force as Side) || undefined, text: await file.text(), attach },
            c,
            (s) => show(file.name + ' · ' + s),
            first,
          )
        return n
      },
      !!attach || !!rival,
    )
  }
  return (
    <div
      className="stack importer"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        mode(false)
        filesIn([...e.dataTransfer.files])
      }}
    >
      {children}
      {!attach && (
        <div className="switch">
          <button aria-pressed={!api} onClick={() => mode(false)}>
            <Upload /> Importar PGN
          </button>
          <button aria-pressed={api} onClick={() => mode(true)}>
            <CloudDownload /> Chess.com
          </button>
        </div>
      )}
      <label>
        {api ? 'Usuário público' : 'Seu nome no PGN'}
        <input
          aria-label="Jogador"
          value={name}
          maxLength={60}
          readOnly={!!initial || !!rival}
          placeholder="Nome do jogador"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {api ? (
        <>
          <p>
            O Atlas é independente e não tem afiliação com o Chess.com. A consulta envia o usuário à API
            pública para ler o perfil e as partidas encerradas. Confira os{' '}
            <a target="_blank" rel="noreferrer" href="https://www.chess.com/legal/user-agreement">
              termos
            </a>
            .
          </p>

          {initial && (
            <label>
              Atualizar um mês específico
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            </label>
          )}
        </>
      ) : (
        <>
          <input
            hidden
            type="file"
            accept=".pgn,.txt"
            multiple={!attach}
            ref={input}
            onChange={(e) => filesIn([...(e.target.files ?? [])])}
          />
          <button className="drop" onClick={() => input.current?.click()}>
            <Upload />
            {files.length
              ? files.length + ' arquivo(s) selecionado(s)'
              : 'Escolher ou arrastar arquivos PGN'}
          </button>
          <textarea
            aria-label="Texto PGN"
            placeholder="Ou cole o PGN aqui"
            value={text}
            maxLength={32000000}
            onChange={(e) => setText(e.target.value)}
          />
          {!attach && (
            <Select
              label="Sua cor"
              items={[
                ['', 'Identificar cor pelo nome'],
                ['white', 'Sempre de brancas'],
                ['black', 'Sempre de pretas'],
              ]}
              value={force}
              onChange={color}
            />
          )}
        </>
      )}
      <button
        className="primary"
        disabled={!name.trim() || (!api && !files.length && !text.trim())}
        onClick={submit}
      >
        {api
          ? initial?.remaining?.length
            ? 'Retomar sincronização'
            : 'Sincronizar'
          : attach
            ? 'Conferir e anexar'
            : 'Importar partidas'}{' '}
        <ArrowRight />
      </button>
      {!initial && !rival && (
        <>
          <button
            className="link center"
            onClick={() => {
              if (profiles.some((p) => p.demo)) return choose('demo')
              const p = { id: 'demo', name: 'Atlas', demo: true }
              start(p, (c, s, f) => ingest({ profile: p }, c, s, f))
            }}
          >
            Explorar demonstração <ArrowRight />
          </button>
          <div className="row wrap backup-link">
            {profiles.map((p) => (
              <button className="link" key={p.id} onClick={() => choose(p.id)}>
                {p.demo ? 'Demonstração' : p.name}
              </button>
            ))}
            <Restore choose={choose} />
          </div>
        </>
      )}
    </div>
  )
}
export function Account({ name, start }: { name: string; start: Start }) {
  const { p, choose, dialog, games, notes, collections, attempts, profiles, engine, params } = useApp()
  const close = () => dialog('')
  const downloadBackup = () =>
    download('atlas.backup.json', JSON.stringify({ version: 1, p, games, notes, collections, attempts }))
  const dates = Object.values(p.sync ?? {})
  return (
    <Modal title={name === 'menu' ? (p.demo ? 'Demonstração' : p.name) : name} close={close}>
      {name === 'menu' ? (
        <>
          <p>
            {count(games.length)} · Neste navegador{' '}
            {dates.length > 0 &&
              '· ' + dates.length + ' meses · ' + new Date(Math.max(...dates)).toLocaleString('pt-BR')}
          </p>
          <div className="menu">
            {profiles
              .filter((x) => x.id !== p.id)
              .map((x) => (
                <button key={x.id} onClick={() => choose(x.id)}>
                  Abrir {x.demo ? 'demonstração' : x.name}
                </button>
              ))}
            <button onClick={() => dialog('Outro perfil')}>Outro perfil</button>
            {!p.demo && (
              <button onClick={() => dialog('Importar e sincronizar')}>Importar e sincronizar</button>
            )}
            <button onClick={() => dialog('Análise local')}>
              Análise local {p.queue?.length ? '· ' + p.queue.length : ''}
            </button>
            <button onClick={() => dialog('Preferências')}>Preferências</button>
            <button onClick={() => dialog('Backup e dados')}>Backup e dados</button>
          </div>
          {!!p.errors?.length && (
            <details>
              <summary>Exclusões da última importação</summary>
              {p.errors.map((x, i) => (
                <p key={i}>{x}</p>
              ))}
            </details>
          )}
        </>
      ) : name === 'Backup e dados' ? (
        <>
          <p>
            Os dados ficam neste navegador. Salve uma cópia antes de trocar de dispositivo ou limpar o
            armazenamento.
          </p>
          <button className="primary" onClick={downloadBackup}>
            Exportar backup JSON
          </button>
          <Restore choose={choose} />
          <button className="outline" onClick={() => download('partidas.pgn', exportPgn(games, notes))}>
            Exportar PGN com notas
          </button>
          <button className="outline" onClick={() => download('partidas.csv', csv(games))}>
            Exportar CSV
          </button>
          <button
            className="link"
            onClick={async () => {
              if (confirm('Remover as avaliações locais? As notas ficam salvas.')) {
                engine.cancel()
                await clearAnalyses(p.id)
              }
            }}
          >
            Limpar avaliações locais
          </button>
          <button
            className="down"
            onClick={async () => {
              if (
                confirm(
                  'Apagar definitivamente o perfil ' +
                    p.name +
                    ' e todos os dados dele neste navegador?',
                )
              ) {
                engine.stop()
                await erase(p.id)
                choose('')
              }
            }}
          >
            Apagar perfil
          </button>
        </>
      ) : name === 'Preferências' ? (
        <>
          {(
            [
              ['size', 'Questões por sessão', 10, 1, 50],
              ['gap', 'Intervalo entre sessões (min)', 60, 5, 240],
              ['threshold', 'Vantagem estável (centipeões)', 200, 50, 900],
            ] as const
          ).map(([field, label, v, min, max]) => (
            <label key={field}>
              {label}
              <input
                type="number"
                min={min}
                max={max}
                defaultValue={p[field] ?? v}
                onChange={(e) => {
                  if (e.target.value && e.target.validity.valid)
                    void db.profiles.update(p.id, {
                      [field]: Number(e.target.value),
                    } as Partial<Profile>)
                }}
              />
            </label>
          ))}
        </>
      ) : name === 'Análise local' ? (
        <>
          <p>
            Stockfish 19 Lite · uma thread · 16 MB de hash. Deixe a aba aberta. A fila retoma pelo último
            trecho salvo.
          </p>
          <Select
            label="Orçamento"
            value={plans[p.plan ?? 0]}
            items={plans}
            onChange={(v) => {
              engine.stop()
              void db.profiles.update(p.id, { plan: plans.indexOf(v) })
            }}
          />
          <p>
            {games.filter((g) => g.analysis?.complete).length} de {games.length} analisadas
          </p>
          {engine.status ? (
            <button className="outline" onClick={engine.stop}>
              Pausar
            </button>
          ) : (
            <>
              {!!p.queue?.length && (
                <button
                  className="primary"
                  onClick={() => {
                    void engine.run()
                    close()
                  }}
                >
                  Retomar fila
                </button>
              )}
              {[10, games.length]
                .filter((v, i) => i || v < games.length)
                .map((n) => (
                  <button
                    key={n}
                    className="outline"
                    onClick={() => {
                      void engine.run(games.slice(0, n))
                      close()
                    }}
                  >
                    {n === games.length ? 'Analisar todas' : 'Analisar as 10 recentes'}
                  </button>
                ))}
            </>
          )}
          {!!p.queue?.length && <button onClick={engine.cancel}>Cancelar fila</button>}
        </>
      ) : (
        <Importer
          rival={name === 'Importar adversário' ? params.name : undefined}
          initial={name === 'Outro perfil' || name === 'Importar adversário' ? undefined : p}
          profiles={profiles}
          choose={choose}
          start={start}
          attach={name === 'Anexar PGN' ? games.find((g) => g.id === params.id) : undefined}
        />
      )}
    </Modal>
  )
}
