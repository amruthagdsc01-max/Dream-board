import { Download, Share2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { adapt } from '../lib/arrange'
import { download, makeFile, renderPage, type FileKind } from '../lib/export'
import { FORMATS } from '../model/presets'
import type { FormatId } from '../model/types'
import { pageOf, useEditor } from '../store/editor'

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const project = useEditor((s) => s.project)!
  const [format, setFormat] = useState<FormatId>(project.format)
  const [kind, setKind] = useState<FileKind>(FORMATS[project.format].mm ? 'pdf' : 'png')
  const [watermark, setWatermark] = useState(true)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const spec = FORMATS[format]
  const saved = project.pages[format]
  const page = saved ?? adapt(pageOf(project), project.format, format)

  useEffect(() => {
    let live = true
    setPreview('')
    void renderPage(page, format, 520 * (spec.w > spec.h ? 1 : spec.w / spec.h), watermark)
      .then((c) => { if (live) setPreview(c.toDataURL('image/jpeg', 0.85)) })
      .catch(() => live && setError('Preview could not be drawn.'))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, watermark])

  async function run(share: boolean) {
    setBusy(true)
    setError('')
    try {
      const file = await makeFile(page, format, share && kind === 'pdf' ? 'jpg' : kind, project.name, watermark)
      if (share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: project.title, text: `My ${project.year} vision board ✨` })
      else download(file, file.name)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError(e instanceof Error ? e.message : 'Export failed.')
    }
    setBusy(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#4a2533]/50 p-3" onClick={onClose}>
      <div role="dialog" aria-label="Preview and export" className="flex max-h-full w-full max-w-3xl flex-col gap-4 overflow-auto rounded-3xl bg-white p-5 md:flex-row" onClick={(e) => e.stopPropagation()}>
        <div className="flex min-h-52 flex-1 items-center justify-center rounded-2xl bg-rose-50 p-3">
          {preview ? <img src={preview} alt="Preview of your board" className="max-h-[60vh] max-w-full shadow-lg" /> : <p>Drawing your preview…</p>}
        </div>
        <div className="md:w-60">
          <div className="flex items-center justify-between"><h2 className="font-display text-2xl">Export</h2><button className="icon" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
          <span className="label">Size</span>
          <div className="grid grid-cols-2 gap-1">{Object.values(FORMATS).map((f) => <button key={f.id} className={`btn justify-center ${format === f.id ? 'on' : ''}`} onClick={() => { setFormat(f.id); setKind(f.mm ? 'pdf' : 'png') }}>{f.name}</button>)}</div>
          <p className="mt-1 text-xs">{spec.px[0]} × {spec.px[1]} pixels{spec.mm ? ' · 300 DPI' : ''}{!saved && '. Adapted automatically; switch to this size in the editor to fine-tune it.'}</p>
          <span className="label">File type</span>
          <div className="flex gap-1">{(['png', 'jpg', 'pdf'] as const).map((k) => <button key={k} className={`btn uppercase ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{k === 'jpg' ? 'jpeg' : k}</button>)}</div>
          <label className="mt-3 flex items-center gap-2 text-xs font-bold"><input type="checkbox" className="accent-rose-500" checked={watermark} onChange={(e) => setWatermark(e.target.checked)} />Add “made with Dreamboard”</label>
          {page.items.some((i) => i.type === 'photo' && !i.assetId) && <p className="mt-2 text-xs font-bold">Empty photo spaces are left out of the file.</p>}
          {error && <p role="alert" className="mt-2 text-xs font-bold text-red-700">{error}</p>}
          <button className="btn-primary mt-4 w-full" disabled={busy} onClick={() => run(false)}><Download size={16} />{busy ? 'Creating…' : 'Download'}</button>
          {'share' in navigator && <button className="btn mt-2 w-full justify-center" disabled={busy} onClick={() => run(true)}><Share2 size={15} />Share</button>}
        </div>
      </div>
    </div>
  )
}
