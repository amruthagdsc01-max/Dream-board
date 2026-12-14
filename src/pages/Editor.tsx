import { Check, Download, FolderTree, Home, ImagePlus, LayoutTemplate, Palette, Redo2, Save, SlidersHorizontal, Sparkles, Sticker, Type, Undo2, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { EditorCanvas } from '../canvas/EditorCanvas'
import { ExportDialog } from '../editor/ExportDialog'
import { addItem, arrangeBoard, Panel, type PanelId, type UploadState } from '../editor/Panels'
import { duplicate, Properties, remove } from '../editor/Properties'
import { photo } from '../lib/items'
import { importPictures } from '../lib/storage'
import { FORMATS } from '../model/presets'
import type { AssetMeta, FormatId, Item } from '../model/types'
import { pageOf, useEditor } from '../store/editor'

const TABS: [PanelId, string, typeof Type][] = [
  ['uploads', 'Pictures', ImagePlus], ['text', 'Text', Type], ['affirm', 'Affirm', Sparkles], ['stickers', 'Stickers', Sticker],
  ['categories', 'Categories', FolderTree], ['backgrounds', 'Colours', Palette], ['templates', 'Templates', LayoutTemplate],
]

const framed = (a: AssetMeta, cx: number, cy: number, width: number) => {
  const h = width * (a.h / a.w) + width * 0.07
  return photo({ assetId: a.id, x: cx - width / 2, y: cy - h / 2, w: width, h, rotation: (Math.random() - 0.5) * 6 })
}

export default function Editor({ id }: { id: string }) {
  const project = useEditor((s) => s.project)
  const selected = useEditor((s) => s.selected)
  const status = useEditor((s) => s.status)
  const history = useEditor((s) => s.history)
  const { open, close, save, undo, redo, meta, setFormat, select } = useEditor.getState()
  const [panel, setPanel] = useState<PanelId | null>(() => (innerWidth >= 1024 ? 'uploads' : null))
  const [sheet, setSheet] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [upload, setUpload] = useState<UploadState | null>(null)
  const [missing, setMissing] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const target = useRef<{ replace?: string; category?: string }>({})

  useEffect(() => {
    void open(id).then((ok) => setMissing(!ok))
    const flush = () => void save()
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('pagehide', flush)
      void close()
    }
  }, [id, open, close, save])

  /** Put a stored picture on the canvas: into the selected or first empty space, else where asked. */
  const place = useCallback((assetId: string, at?: { x: number; y: number }) => {
    const { project: p, selected: sel, edit, patch } = useEditor.getState()
    if (!p) return
    const asset = p.assets.find((a) => a.id === assetId)
    if (!asset) return
    const empty = pageOf(p).items.filter((i) => i.type === 'photo' && !i.assetId)
    const slot = empty.find((i) => i.id === sel) ?? (at ? undefined : empty[0])
    if (slot) return patch(slot.id, { assetId })
    const f = FORMATS[p.format]
    const item = framed(asset, at?.x ?? f.w / 2, at?.y ?? f.h / 2, Math.min(f.w, f.h) * 0.3)
    edit((page) => ({ ...page, items: [...page.items, item] }))
    select(item.id)
  }, [select])

  const addFiles = useCallback(async (files: File[], category = '', at?: { x: number; y: number }) => {
    const images = files.filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic)$/i.test(f.name))
    if (!images.length || !useEditor.getState().project) return
    const replace = target.current.replace
    target.current = {}
    setPanel((p) => (innerWidth >= 1024 ? 'uploads' : p))
    setUpload({ done: 0, total: images.length, failed: [] })
    const { added, failed } = await importPictures(images, category, (done, total) => setUpload({ done, total, failed: [] }))
    setUpload({ done: images.length, total: images.length, failed })
    const { project: p, edit, patch } = useEditor.getState()
    if (!p || !added.length) return
    meta({ assets: [...p.assets, ...added] })
    if (replace) return patch(replace, { assetId: added[0].id, zoom: 1, fx: 0.5, fy: 0.35 })

    // fill empty template spaces first
    const slots = pageOf(p).items.filter((i) => i.type === 'photo' && !i.assetId)
    const fill = new Map(slots.slice(0, added.length).map((s, n) => [s.id, added[n].id]))
    const rest = added.slice(fill.size)
    const bare = !pageOf(p).items.some((i) => i.type === 'photo')
    // a collage re-tiles so that new pictures join the grid
    if (pageOf(p).style === 'collage' && rest.length) {
      if (fill.size) edit((page) => ({ ...page, items: page.items.map((i) => (fill.has(i.id) ? ({ ...i, assetId: fill.get(i.id)! } as Item) : i)) }))
      return arrangeBoard(3, 'collage', rest.map((a) => a.id))
    }
    if (bare && rest.length >= 5) return arrangeBoard(3)
    const f = FORMATS[p.format]
    const size = Math.min(f.w, f.h) * (rest.length > 6 ? 0.2 : 0.3)
    const columns = Math.ceil(Math.sqrt(rest.length))
    const extra: Item[] = rest.map((a, n) => framed(a,
      at ? at.x + (n % columns) * size * 0.6 : (f.w * ((n % columns) + 0.5)) / columns,
      at ? at.y + Math.floor(n / columns) * size * 0.6 : (f.h * (Math.floor(n / columns) + 0.5)) / Math.ceil(rest.length / columns), size))
    edit((page) => ({ ...page, items: [...page.items.map((i) => (fill.has(i.id) ? ({ ...i, assetId: fill.get(i.id)! } as Item) : i)), ...extra] }))
  }, [meta])

  const removeAsset = (assetId: string) => {
    const { project: p, edit } = useEditor.getState()
    if (!p || !confirm('Delete this picture from your board, on every canvas size?')) return
    const strip = (items: Item[]) => items.filter((i) => !(i.type === 'photo' && i.assetId === assetId))
    edit((page) => ({ ...page, items: strip(page.items) }))
    meta({
      assets: p.assets.filter((a) => a.id !== assetId),
      pages: Object.fromEntries(Object.entries(useEditor.getState().project!.pages).map(([k, v]) => [k, { ...v!, items: strip(v!.items) }])),
    })
    select(null)
  }

  const pick = (replace?: string, category?: string) => {
    target.current = { replace, category }
    picker.current!.click()
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLInputElement
      if (/INPUT|TEXTAREA|SELECT/.test(el.tagName) && !['range', 'checkbox', 'color'].includes(el.type)) return
      const mod = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      const { selected: sel, project: p, patch } = useEditor.getState()
      const item = p && pageOf(p).items.find((i) => i.id === sel)
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() }
      else if (mod && k === 'y') { e.preventDefault(); redo() }
      else if (mod && k === 's') { e.preventDefault(); void save() }
      else if (!item) return
      else if (mod && k === 'd') { e.preventDefault(); duplicate(item.id) }
      else if (e.key === 'Delete' || e.key === 'Backspace') remove(item.id)
      else if (e.key === 'Escape') select(null)
      else if (e.key.startsWith('Arrow') && el.type !== 'range' && !item.locked) {
        e.preventDefault()
        const d = e.shiftKey ? 10 : 1
        patch(item.id, { x: item.x + (e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0), y: item.y + (e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0) }, 'nudge')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [undo, redo, save, select])

  if (missing) return <div className="p-10 text-center">That board is not saved in this browser. <a className="underline" href="#/">Go home</a></div>
  if (!project || project.id !== id) return <div className="p-10 text-center">Opening your scrapbook…</div>

  const item = pageOf(project).items.find((i) => i.id === selected)
  const h = history[project.format]
  const props = item
    ? <Properties item={item} onReplace={(itemId) => pick(itemId)} />
    : <p className="text-sm">Click anything on the board to move, resize, rotate or style it. Drop pictures straight onto the canvas.</p>
  const panelBody = panel && (
    <Panel panel={panel} upload={upload} onPick={(c) => pick(undefined, c)} onFiles={(f, c) => void addFiles(f, c)} onRemoveAsset={removeAsset}
      onAsset={(a) => { place(a); if (innerWidth < 1024) setPanel(null) }} />
  )

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-20 flex items-center gap-1 overflow-x-auto border-b border-rose-200 bg-white px-2 py-2">
        <a href="#/" className="icon" title="Home" aria-label="Home"><Home size={18} /></a>
        <input aria-label="Board name" className="font-display w-20 min-w-0 shrink sm:w-32 rounded-lg px-2 py-1 text-lg hover:bg-rose-50 md:w-52" value={project.name} onChange={(e) => meta({ name: e.target.value })} />
        <span role="status" data-testid="save-status" className="hidden shrink-0 items-center gap-1 text-xs sm:flex">
          {status === 'saved' ? <><Check size={13} />Saved</> : status === 'saving' ? 'Saving…' : <b className="text-red-700">Not saved: storage full?</b>}
        </span>
        <div className="flex-1" />
        <select aria-label="Canvas size" className="field !w-auto shrink-0" value={project.format} onChange={(e) => setFormat(e.target.value as FormatId)}>
          {Object.values(FORMATS).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <button className="icon" title="Undo" aria-label="Undo" disabled={!h?.past.length} onClick={undo}><Undo2 size={17} /></button>
        <button className="icon" title="Redo" aria-label="Redo" disabled={!h?.future.length} onClick={redo}><Redo2 size={17} /></button>
        <button className="icon !hidden sm:!inline-flex" title="Save now" aria-label="Save now" onClick={() => void save()}><Save size={17} /></button>
        <button aria-label="Export" className="btn-primary shrink-0 !px-3 !py-1.5" onClick={() => { select(null); setExporting(true) }}><Download size={15} /><span className="hidden sm:inline">Export</span></button>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row">
        <nav aria-label="Tools" className="order-3 flex shrink-0 overflow-x-auto border-t border-rose-200 bg-white lg:order-1 lg:w-20 lg:flex-col lg:border-r lg:border-t-0">
          {TABS.map(([tab, name, Icon]) => (
            <button key={tab} aria-pressed={panel === tab} className={`flex min-w-16 flex-1 cursor-pointer flex-col items-center gap-1 py-2 text-[11px] font-bold lg:flex-none lg:py-3 ${panel === tab ? 'bg-rose-100 text-rose-700' : ''}`}
              onClick={() => { setPanel(panel === tab ? null : tab); setSheet(false) }}>
              <Icon size={19} />{name}
            </button>
          ))}
          {item && (
            <button className="flex min-w-16 flex-col items-center gap-1 bg-rose-500 py-2 text-[11px] font-bold text-white lg:hidden" onClick={() => { setSheet(true); setPanel(null) }}>
              <SlidersHorizontal size={19} />Edit
            </button>
          )}
        </nav>

        {panel && (
          <aside aria-label="Library" className="order-2 max-h-[42dvh] overflow-auto border-t border-rose-200 bg-white p-3 lg:max-h-none lg:w-72 lg:shrink-0 lg:border-r lg:border-t-0">
            <button className="icon float-right lg:hidden" aria-label="Close panel" onClick={() => setPanel(null)}><X size={16} /></button>
            <h2 className="font-display mb-2 text-xl">{TABS.find((t) => t[0] === panel)![1]}</h2>
            {panelBody}
          </aside>
        )}

        <main className="order-1 flex min-h-0 flex-1 flex-col lg:order-3">
          <EditorCanvas onFiles={(f, at) => void addFiles(f, '', at)} onAsset={place} onPlaceholder={(itemId) => { select(itemId); if (!project.assets.length) pick(); else setPanel('uploads') }} />
        </main>

        <aside aria-label="Properties" className="order-4 hidden w-72 shrink-0 overflow-auto border-l border-rose-200 bg-white p-3 lg:block">{props}</aside>
        {sheet && item && (
          <aside aria-label="Edit element" className="absolute inset-x-0 bottom-14 z-30 max-h-[50%] overflow-auto rounded-t-3xl border border-rose-200 bg-white p-4 shadow-2xl lg:hidden">
            <button className="icon float-right" aria-label="Close editing" onClick={() => setSheet(false)}><X size={18} /></button>
            {props}
          </aside>
        )}
      </div>

      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
      <input ref={picker} data-testid="file-input" type="file" accept="image/*" multiple hidden
        onChange={(e) => { void addFiles([...(e.target.files ?? [])], target.current.category); e.target.value = '' }} />
      {/* keep addItem reachable for keyboard users */}
      <button className="sr-only" onClick={() => addItem((x, y) => photo({ x: x - 150, y: y - 180, w: 300, h: 360 }))}>Add an empty photo space</button>
    </div>
  )
}
