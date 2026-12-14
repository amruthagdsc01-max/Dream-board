import { ImagePlus, Plus, Shuffle, Trash2, Wand2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { arrange } from '../lib/arrange'
import { extras } from '../lib/collage'
import { assetUrl } from '../lib/images'
import { sticker, text, uid } from '../lib/items'
import { AFFIRMATIONS, FORMATS, TEMPLATES, THEMES, themeById } from '../model/presets'
import { EMOJIS, STICKERS } from '../model/stickers'
import type { AssetMeta, Item, Page, Project, LayoutStyle } from '../model/types'
import { pageOf, useEditor } from '../store/editor'

export type PanelId = 'uploads' | 'text' | 'affirm' | 'stickers' | 'categories' | 'backgrounds' | 'templates'

/** Put a new element in the middle of the canvas and select it. */
export function addItem(make: (cx: number, cy: number, unit: number) => Item) {
  const { project, edit, select } = useEditor.getState()
  if (!project) return
  const f = FORMATS[project.format]
  const n = pageOf(project).items.length % 6
  const item = make(f.w / 2 + n * 14, f.h / 2 + n * 14, Math.min(f.w, f.h) / 1080)
  edit((p) => ({ ...p, items: [...p.items, item] }))
  select(item.id)
}

/** `add` limits the newly placed pictures; without it every picture in the library joins the board. */
export function arrangeBoard(seed: number, style?: LayoutStyle, add?: string[]) {
  const { project, edit, select } = useEditor.getState()
  if (!project) return
  const page = pageOf(project)
  const wanted = style ?? page.style ?? 'scrapbook'
  const assets = new Map(project.assets.map((a) => [a.id, a]))
  // keep every picture that is on the board and add the ones that are not yet
  const items = page.items.flatMap((i) => (i.type === 'photo' && i.assetId ? [i] : []))
  const onBoard = new Set(items.map((i) => i.assetId))
  const rest = (add ?? project.assets.map((a) => a.id)).filter((id) => !onBoard.has(id))
  const aspect = (id: string) => (assets.has(id) ? assets.get(id)!.w / assets.get(id)!.h : 0.75)
  let photos = [
    ...items.map((from) => ({ assetId: from.assetId, aspect: aspect(from.assetId), from })),
    ...rest.map((id) => ({ assetId: id, aspect: aspect(id), from: undefined })),
  ]
  // a template without pictures keeps its empty spaces
  if (!photos.length) photos = page.items.flatMap((i) => (i.type === 'photo' ? [{ assetId: '', aspect: i.w / i.h, from: undefined }] : []))
  select(null)
  if (!photos.length) return edit((p) => ({ ...p, style: wanted }))
  const notes = page.items.flatMap((i) => (i.type === 'text' && (i.tape || i.box) && !i.part ? [i.text] : []))
  const next = arrange({ format: project.format, info: project, photos, notes: notes.length ? notes : AFFIRMATIONS.General.slice(0, 3), seed, style: wanted })
  edit(() => ({ ...next, items: [...next.items, ...extras(page)] }))
}

function LayoutPicker({ project }: { project: Project }) {
  const current = pageOf(project).style ?? 'scrapbook'
  return (
    <div className="mt-2">
      <span className="label !mt-0">Layout style</span>
      <div className="grid grid-cols-2 gap-1">
        {(['scrapbook', 'collage'] as const).map((s) => (
          <button key={s} aria-pressed={current === s} className={`btn justify-center capitalize ${current === s ? 'on' : ''}`} onClick={() => current !== s && arrangeBoard(3, s)}>{s}</button>
        ))}
      </div>
    </div>
  )
}

export interface UploadState { done: number; total: number; failed: string[] }
interface Props {
  panel: PanelId
  upload: UploadState | null
  onPick: (category: string) => void
  onFiles: (files: File[], category: string) => void
  onAsset: (assetId: string) => void
  onRemoveAsset: (assetId: string) => void
}

function Thumb({ asset }: { asset: AssetMeta }) {
  const [src, setSrc] = useState('')
  useEffect(() => { void assetUrl(asset.id, 'thumb').then(setSrc) }, [asset.id])
  return <img src={src || undefined} alt={asset.name} loading="lazy" className="h-full w-full object-cover" />
}

function Uploads({ project, upload, onPick, onFiles, onAsset, onRemoveAsset }: Props & { project: Project }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const used = new Set(pageOf(project).items.flatMap((i) => (i.type === 'photo' ? [i.assetId] : [])))
  const shown = project.assets.filter((a) => (!category || a.category === category) && a.name.toLowerCase().includes(query.toLowerCase()))
  return (
    <>
      <div className="cursor-pointer rounded-2xl border-2 border-dashed border-rose-300 bg-rose-50 p-4 text-center" onClick={() => onPick(category)}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFiles([...e.dataTransfer.files], category) }}>
        <ImagePlus className="mx-auto mb-1" />
        <b>Upload pictures</b>
        <p className="text-xs">or drop them here. Pick as many as you like.</p>
      </div>
      {upload && (
        <div role="status" className="mt-2 text-xs">
          {upload.done < upload.total ? `Adding ${upload.done} of ${upload.total}…` : `${upload.total - upload.failed.length} pictures added.`}
          <progress className="w-full accent-rose-500" value={upload.done} max={upload.total} />
          {upload.failed.length > 0 && <p className="font-bold text-red-700">Could not add: {upload.failed.join(', ')}. Use JPG, PNG, WEBP or GIF.</p>}
        </div>
      )}
      <LayoutPicker project={project} />
      <button className="btn mt-2 w-full justify-center" disabled={!project.assets.length} onClick={() => arrangeBoard(Date.now() % 100000)}><Wand2 size={15} />Arrange my pictures for me</button>
      <input className="field mt-2" placeholder="Search pictures" aria-label="Search pictures" value={query} onChange={(e) => setQuery(e.target.value)} />
      <select className="field mt-2" aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">All categories ({project.assets.length})</option>
        {project.categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({project.assets.filter((a) => a.category === c.id).length})</option>)}
      </select>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {shown.map((a) => (
          <div key={a.id} data-testid="asset" className="group relative">
            <button className="block aspect-square w-full cursor-pointer overflow-hidden rounded-lg bg-rose-100" title={`Add ${a.name} to the board`} draggable
              onDragStart={(e) => e.dataTransfer.setData('text/asset', a.id)} onClick={() => onAsset(a.id)}>
              <Thumb asset={a} />
            </button>
            {used.has(a.id) && <span className="pointer-events-none absolute left-1 top-1 rounded bg-white/90 px-1 text-[10px] font-bold">on board</span>}
            <button className="absolute right-1 top-1 cursor-pointer rounded-full bg-white/90 p-0.5" aria-label={`Delete ${a.name}`} title="Delete picture" onClick={() => onRemoveAsset(a.id)}><X size={12} /></button>
            <select aria-label={`Category for ${a.name}`} className="w-full truncate text-[10px]" value={a.category}
              onChange={(e) => useEditor.getState().meta({ assets: project.assets.map((x) => (x.id === a.id ? { ...x, category: e.target.value } : x)) })}>
              <option value="">No category</option>
              {project.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        ))}
      </div>
      {!project.assets.length && <p className="mt-3 text-center text-xs">Your pictures will appear here. They stay on this device.</p>}
    </>
  )
}

function TextPanel({ project }: { project: Project }) {
  const theme = themeById(project.themeId)
  const { ink, paper, accent } = project.palette
  const presets: [string, string, Partial<Parameters<typeof text>[0]>][] = [
    ['Add a heading', 'My Big Dream', { size: 80, font: theme.heading, bold: true, color: ink, paper }],
    ['Add a subheading', 'This is the year', { size: 52, font: theme.script, color: accent, paper }],
    ['Add a caption', 'a little note to myself', { size: 34, font: 'Cormorant Garamond', italic: true, color: ink, paper }],
    ['Add a handwritten note', 'Dear me, keep going ♡', { size: 40, font: 'Caveat', color: ink, paper, tape: true, shadow: true }],
  ]
  return (
    <div className="grid gap-2">
      {presets.map(([label, value, o]) => (
        <button key={label} className="btn justify-center" onClick={() => addItem((x, y, u) => text({ ...o, text: value, size: o.size! * u, x: x - 260 * u, y: y - 40 * u, w: 520 * u }))}>{label}</button>
      ))}
      <p className="text-xs">Double-click any words on the board to type right there.</p>
    </div>
  )
}

function Affirmations({ project }: { project: Project }) {
  const [query, setQuery] = useState('')
  const [own, setOwn] = useState('')
  const add = (value: string) => addItem((x, y, u) => text({ x: x - 170 * u, y: y - 60 * u, w: 340 * u, text: value, size: 38 * u, color: project.palette.ink, paper: project.palette.paper, tape: true, shadow: true, rotation: -2 }))
  return (
    <>
      <textarea className="field" rows={2} placeholder="Write your own affirmation" aria-label="Your own affirmation" value={own} onChange={(e) => setOwn(e.target.value)} />
      <button className="btn mt-1 w-full justify-center" disabled={!own.trim()} onClick={() => { add(own.trim()); setOwn('') }}><Plus size={14} />Add mine</button>
      <input className="field mt-3" placeholder="Search affirmations" aria-label="Search affirmations" value={query} onChange={(e) => setQuery(e.target.value)} />
      {Object.entries(AFFIRMATIONS).map(([group, list]) => {
        const shown = list.filter((a) => `${group} ${a}`.toLowerCase().includes(query.toLowerCase()))
        return shown.length ? (
          <div key={group}>
            <span className="label">{group}</span>
            {shown.map((a) => <button key={a} className="mb-1 block w-full cursor-pointer rounded-lg border border-rose-200 bg-white p-2 text-left text-lg hover:bg-rose-50" style={{ fontFamily: 'Caveat' }} onClick={() => add(a)}>{a}</button>)}
          </div>
        ) : null
      })}
    </>
  )
}

function Stickers() {
  const [query, setQuery] = useState('')
  const match = STICKERS.filter((s) => `${s.name} ${s.group}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <>
      <input className="field" placeholder="Search stickers" aria-label="Search stickers" value={query} onChange={(e) => setQuery(e.target.value)} />
      {[...new Set(match.map((s) => s.group))].map((group) => (
        <div key={group}>
          <span className="label">{group}</span>
          <div className="grid grid-cols-3 gap-2">
            {match.filter((s) => s.group === group).map((s) => (
              <button key={s.id} title={s.name} aria-label={`Sticker: ${s.name}`} className="flex aspect-square cursor-pointer items-center rounded-lg bg-rose-50 p-1 hover:bg-rose-100"
                onClick={() => addItem((x, y, u) => sticker(s.id, x - 80 * u, y - 80 * u, 160 * u))}>
                <img src={s.src} alt="" loading="lazy" className="max-h-full w-full object-contain" />
              </button>
            ))}
          </div>
        </div>
      ))}
      {!query && (
        <>
          <span className="label">Emojis</span>
          <div className="grid grid-cols-5 gap-1">
            {EMOJIS.map((e) => <button key={e} aria-label={`Emoji ${e}`} className="cursor-pointer rounded-lg p-1 text-2xl hover:bg-rose-100" onClick={() => addItem((x, y, u) => text({ x: x - 70 * u, y: y - 70 * u, w: 140 * u, text: e, size: 96 * u }))}>{e}</button>)}
          </div>
        </>
      )}
    </>
  )
}

function Categories({ project }: { project: Project }) {
  const [name, setName] = useState('')
  const meta = useEditor((s) => s.meta)
  return (
    <>
      <p className="mb-2 text-xs">Categories help you organise your pictures. They don't fix where anything sits.</p>
      <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { meta({ categories: [...project.categories, { id: uid(), name: name.trim() }] }); setName('') } }}>
        <input className="field" placeholder="New category" aria-label="New category" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" aria-label="Add category"><Plus size={14} /></button>
      </form>
      {project.categories.map((c) => (
        <div key={c.id} className="mt-1 flex items-center gap-1">
          <input className="field" aria-label={`Rename ${c.name}`} value={c.name} onChange={(e) => meta({ categories: project.categories.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)) })} />
          <span className="w-6 text-center text-xs">{project.assets.filter((a) => a.category === c.id).length}</span>
          <button className="icon" aria-label={`Delete ${c.name}`} title="Delete category (pictures are kept)"
            onClick={() => meta({ categories: project.categories.filter((x) => x.id !== c.id), assets: project.assets.map((a) => (a.category === c.id ? { ...a, category: '' } : a)) })}><Trash2 size={14} /></button>
        </div>
      ))}
    </>
  )
}

/** Recolour the current page from the old palette to the new one. */
export function applyPalette(themeId: string, palette: Project['palette']) {
  const { project, edit, meta } = useEditor.getState()
  if (!project) return
  const old = project.palette
  const swap = (c: string) => {
    const role = (Object.keys(old) as (keyof typeof old)[]).find((k) => old[k].toLowerCase() === c.toLowerCase())
    return role ? palette[role] : c
  }
  edit((p): Page => ({
    ...p,
    background: palette.bg,
    pattern: themeId === project.themeId ? p.pattern : themeById(themeId).pattern,
    items: p.items.map((i) => (i.type === 'text' ? { ...i, color: swap(i.color), paper: i.paper && swap(i.paper) } : i)),
  }), 'palette')
  meta({ themeId, palette })
}

function Backgrounds({ project }: { project: Project }) {
  const edit = useEditor((s) => s.edit)
  const page = pageOf(project)
  const names = { bg: 'Background', paper: 'Note paper', card: 'Title card', accent: 'Highlight', ink: 'Words' }
  return (
    <>
      <span className="label">Aesthetic</span>
      <div className="grid grid-cols-2 gap-2">
        {THEMES.map((t) => (
          <button key={t.id} onClick={() => applyPalette(t.id, t.palette)} className={`cursor-pointer rounded-xl border p-2 text-left text-xs font-bold ${project.themeId === t.id ? 'border-rose-400 ring-2 ring-rose-300' : 'border-rose-200'}`}>
            <span className="mb-1 flex h-4 overflow-hidden rounded">{Object.values(t.palette).map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>
            {t.name}
          </button>
        ))}
      </div>
      <span className="label">Custom colours</span>
      {(Object.keys(names) as (keyof typeof names)[]).map((k) => (
        <label key={k} className="mb-1 flex items-center justify-between text-xs">
          {names[k]}
          <input type="color" aria-label={names[k]} value={project.palette[k]} onChange={(e) => applyPalette(project.themeId, { ...project.palette, [k]: e.target.value })} className="h-7 w-12 cursor-pointer" />
        </label>
      ))}
      <span className="label">Paper pattern</span>
      <div className="flex flex-wrap gap-1">
        {(['plain', 'dots', 'grid', 'lines'] as const).map((p) => <button key={p} className={`btn capitalize ${page.pattern === p ? 'on' : ''}`} onClick={() => edit((pg) => ({ ...pg, pattern: p }))}>{p}</button>)}
      </div>
    </>
  )
}

function Templates({ project }: { project: Project }) {
  const { edit, select, meta } = useEditor.getState()
  const use = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!
    const theme = themeById(t.theme)
    const info = { ...project, themeId: theme.id, palette: theme.palette, title: t.title, subtitle: t.subtitle }
    const photos = project.assets.length
      ? project.assets.map((a) => ({ assetId: a.id, aspect: a.w / a.h }))
      : Array.from({ length: t.slots }, (_, i) => ({ assetId: '', aspect: [0.75, 1, 0.8, 1.35][i % 4] }))
    select(null)
    edit((p) => arrange({ format: project.format, info, photos, notes: t.notes, stickers: t.stickers, style: p.style }))
    meta({ themeId: theme.id, palette: theme.palette, title: t.title, subtitle: t.subtitle })
  }
  return (
    <>
      <LayoutPicker project={project} />
      <p className="my-2 text-xs">A template rearranges this canvas and keeps your pictures. Undo brings the old design back.</p>
      {TEMPLATES.map((t) => <button key={t.id} className="btn mb-1 w-full" onClick={() => use(t.id)}><span className="h-4 w-4 rounded-full" style={{ background: themeById(t.theme).palette.accent }} />{t.name}</button>)}
      <button className="btn mt-2 w-full justify-center" onClick={() => arrangeBoard(Date.now() % 100000)}><Shuffle size={14} />Shuffle layout</button>
    </>
  )
}

export function Panel(props: Props) {
  const project = useEditor((s) => s.project)!
  switch (props.panel) {
    case 'uploads': return <Uploads {...props} project={project} />
    case 'text': return <TextPanel project={project} />
    case 'affirm': return <Affirmations project={project} />
    case 'stickers': return <Stickers />
    case 'categories': return <Categories project={project} />
    case 'backgrounds': return <Backgrounds project={project} />
    case 'templates': return <Templates project={project} />
  }
}
