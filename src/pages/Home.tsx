import { Copy, DownloadCloud, Pencil, Plus, Share2, Trash2, UploadCloud } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { download } from '../lib/export'
import { backup, deleteProject, duplicateProject, listProjects, restore, saveProject } from '../lib/storage'
import { TEMPLATES, themeById } from '../model/presets'
import { stickerById } from '../model/stickers'
import type { Project } from '../model/types'

const S = ({ id, className }: { id: string; className: string }) => <img src={stickerById.get(id)!.src} alt="" aria-hidden className={`pointer-events-none absolute ${className}`} />

function TemplateCard({ id }: { id: string }) {
  const t = TEMPLATES.find((x) => x.id === id)!
  const { palette } = themeById(t.theme)
  return (
    <a href={`#/new/${t.id}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl shadow transition group-hover:-translate-y-1 group-hover:shadow-xl" style={{ background: palette.bg }}>
        {[[6, 8, -7], [62, 6, 6], [8, 56, 5], [66, 58, -5], [36, 4, 3], [37, 66, -3]].map(([x, y, r], i) => (
          <span key={i} className="absolute block h-[34%] w-[28%] bg-white p-1 pb-3 shadow" style={{ left: `${x}%`, top: `${y}%`, rotate: `${r}deg` }}>
            <span className="block h-full" style={{ background: i % 2 ? palette.accent : palette.card === '#FFFFFF' ? palette.paper : palette.card, opacity: 0.6 }} />
          </span>
        ))}
        <span className="font-display absolute inset-x-[14%] top-1/2 -translate-y-1/2 rounded-lg p-2 text-center text-lg leading-tight shadow" style={{ background: palette.paper, color: palette.ink }}>{t.title}</span>
      </div>
      <p className="mt-2 text-center font-bold">{t.name}</p>
    </a>
  )
}

export default function Home() {
  const [boards, setBoards] = useState<Project[] | null>(null)
  const [message, setMessage] = useState('')
  const refresh = useCallback(() => void listProjects().then(setBoards).catch(() => { setBoards([]); setMessage('This browser is blocking storage, so boards cannot be saved. Try a normal (not private) window.') }), [])
  useEffect(refresh, [refresh])

  const rename = async (p: Project) => {
    const name = prompt('Rename your board', p.name)?.trim()
    if (name) { await saveProject({ ...p, name, updatedAt: Date.now() }); refresh() }
  }
  const share = async () => {
    const url = location.origin + location.pathname
    if (navigator.share) await navigator.share({ title: 'Dreamboard', text: 'Make your own vision board ✨', url }).catch(() => {})
    else { await navigator.clipboard.writeText(url); setMessage('Link copied. Paste it into your Instagram or LinkedIn post.') }
  }
  const recent = boards?.[0]

  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-5 py-4">
        <a href="#/" className="font-script text-3xl">Dreamboard ♡</a>
        <button className="btn" onClick={share}><Share2 size={15} />Share</button>
      </header>

      <section className="relative mx-auto max-w-4xl px-5 py-12 text-center md:py-20">
        <S id="bow" className="left-2 top-4 w-16 -rotate-12 md:w-28" />
        <S id="butterfly" className="right-3 top-8 w-14 rotate-12 md:w-24" />
        <S id="sparkle" className="bottom-6 left-6 w-8 md:w-12" />
        <S id="heart" className="bottom-10 right-8 w-9 rotate-6 md:w-14" />
        <h1 className="font-display text-4xl leading-tight md:text-6xl">Your Dreams Deserve<br />a Place to Live.</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg">Collect your dreams, visualize your future and create a life you love.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href="#/new" className="btn-primary !px-7 !py-3 !text-base"><Plus size={18} />Create My Vision Board</a>
          <button className="btn !px-6 !py-3 !text-base" onClick={() => document.getElementById('templates')!.scrollIntoView({ behavior: 'smooth' })}>Explore Templates</button>
        </div>
        {recent && <p className="mt-4"><a className="underline" href={`#/edit/${recent.id}`}>Continue editing “{recent.name}” →</a></p>}
        <p className="mt-6 text-sm">Free · no sign-up · your pictures never leave your device</p>
      </section>

      {message && <p role="status" className="mx-auto mb-4 max-w-xl rounded-xl bg-white p-3 text-center text-sm font-bold">{message}</p>}

      <section className="mx-auto max-w-6xl px-5 py-6" aria-label="My vision boards">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-3xl">My vision boards</h2>
          <label className="btn cursor-pointer"><UploadCloud size={15} />Restore a backup
            <input type="file" accept=".dreamboard,application/json" hidden data-testid="restore"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void restore(file).then(() => { setMessage('Board restored.'); refresh() }, (err) => setMessage(err instanceof SyntaxError ? 'That file is damaged.' : err.message))
              }} />
          </label>
        </div>
        {boards && !boards.length && (
          <div className="mt-4 rounded-3xl border-2 border-dashed border-rose-300 bg-white/60 p-10 text-center">
            <p className="font-hand text-3xl">Your first dream is waiting to be pinned here.</p>
            <a href="#/new" className="btn-primary mt-4 inline-flex">Start a board</a>
          </div>
        )}
        <p className="text-sm">{boards?.length ? 'Most recently edited first. Saved in this browser.' : ''}</p>
        <div className="mt-4 grid grid-cols-2 gap-5 md:grid-cols-4">
          {boards?.map((p) => (
            <article key={p.id} data-testid="board-card" className="rounded-2xl bg-white p-3 shadow">
              <a href={`#/edit/${p.id}`}>
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-rose-50">
                  {p.thumb ? <img src={p.thumb} alt={`Preview of ${p.name}`} className="max-h-full max-w-full" /> : <span className="font-hand text-2xl">{p.year}</span>}
                </div>
                <h3 className="mt-2 truncate font-bold">{p.name}</h3>
                <p className="text-xs">Edited {new Date(p.updatedAt).toLocaleDateString()}</p>
              </a>
              <div className="mt-2 flex justify-between">
                <button className="icon" title="Rename" aria-label={`Rename ${p.name}`} onClick={() => void rename(p)}><Pencil size={15} /></button>
                <button className="icon" title="Duplicate" aria-label={`Duplicate ${p.name}`} onClick={() => void duplicateProject(p.id).then(refresh)}><Copy size={15} /></button>
                <button className="icon" title="Download backup" aria-label={`Back up ${p.name}`} onClick={() => void backup(p).then((b) => download(b, `${p.name}.dreamboard`))}><DownloadCloud size={15} /></button>
                <button className="icon" title="Delete" aria-label={`Delete ${p.name}`} onClick={() => { if (confirm(`Delete “${p.name}” for good?`)) void deleteProject(p.id).then(refresh) }}><Trash2 size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10">
        <h2 className="font-display text-center text-3xl">How it works</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-4">
          {[['Make it yours', 'Name your year and pick an aesthetic.'], ['Add your pictures', 'Upload 5 or 100. They are arranged for you.'], ['Play', 'Drag, resize, add affirmations and stickers.'], ['Keep it close', 'Save it as a wallpaper or a printable PDF.']].map(([t, d], i) => (
            <li key={t} className="rounded-2xl bg-white p-5 shadow" style={{ rotate: `${i % 2 ? 1 : -1}deg` }}>
              <span className="font-script text-4xl text-rose-400">{i + 1}</span><h3 className="font-bold">{t}</h3><p className="text-sm">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="templates" className="mx-auto max-w-6xl px-5 py-10">
        <h2 className="font-display text-center text-3xl">Explore aesthetic templates</h2>
        <div className="mt-6 grid grid-cols-2 gap-5 md:grid-cols-4">
          {TEMPLATES.map((t) => <TemplateCard key={t.id} id={t.id} />)}
          <a href="#/new/blank" className="flex aspect-[4/3] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-rose-300 bg-white/70 font-bold"><Plus />Blank canvas</a>
        </div>
      </section>

      <footer className="px-5 py-10 text-center text-sm">
        <p className="font-hand text-2xl">Your dreams. Your pictures. Your aesthetic. Your future.</p>
        <p className="mt-2">Boards and pictures are stored only in this browser. Clearing site data deletes them, so keep a backup of boards you love.</p>
      </footer>
    </div>
  )
}
