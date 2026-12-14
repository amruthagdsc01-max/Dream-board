import { ImagePlus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { arrange, titleBlock } from '../lib/arrange'
import { uid } from '../lib/items'
import { importPictures, saveProject } from '../lib/storage'
import { DEFAULT_CATEGORIES, FORMATS, TEMPLATES, THEMES, themeById } from '../model/presets'
import type { AssetMeta, FormatId, LayoutStyle, Palette } from '../model/types'

const NAMES: Record<keyof Palette, string> = { bg: 'Background', paper: 'Note paper', card: 'Title card', accent: 'Highlight', ink: 'Words' }

export default function Create({ templateId }: { templateId?: string }) {
  const template = TEMPLATES.find((t) => t.id === templateId)
  const [step, setStep] = useState(0)
  const [owner, setOwner] = useState('')
  const [title, setTitle] = useState(template?.title ?? '')
  const [year, setYear] = useState('2027')
  const [subtitle, setSubtitle] = useState(template?.subtitle ?? '')
  const [themeId, setThemeId] = useState(template?.theme ?? 'pink')
  const [palette, setPalette] = useState<Palette>(themeById(themeId).palette)
  const [format, setFormat] = useState<FormatId>(() => (innerWidth < 800 ? 'phone' : 'laptop'))
  const [style, setStyle] = useState<LayoutStyle>('scrapbook')
  const [files, setFiles] = useState<{ file: File; url: string; category: string }[]>([])
  const [progress, setProgress] = useState('')

  useEffect(() => { scrollTo(0, 0) }, [step])

  const addFiles = (list: File[]) =>
    setFiles((f) => [...f, ...list.filter((x) => x.type.startsWith('image/')).map((file) => ({ file, url: URL.createObjectURL(file), category: '' }))])

  async function finish() {
    setProgress('Preparing your pictures…')
    const assets: AssetMeta[] = []
    const failed: string[] = []
    for (const [i, f] of files.entries()) {
      const r = await importPictures([f.file], f.category, () => setProgress(`Adding picture ${i + 1} of ${files.length}…`))
      assets.push(...r.added)
      failed.push(...r.failed)
    }
    if (failed.length) alert(`These could not be added: ${failed.join(', ')}`)
    const info = { owner: owner.trim(), title: title.trim() || 'My Vision Board', year: year.trim() || '2027', subtitle: subtitle.trim(), themeId, palette }
    const theme = themeById(themeId)
    const f = FORMATS[format]
    const photos = assets.length
      ? assets.map((a) => ({ assetId: a.id, aspect: a.w / a.h }))
      : template ? Array.from({ length: template.slots }, (_, i) => ({ assetId: '', aspect: [0.75, 1, 0.8, 1.35][i % 4] })) : []
    const page = photos.length
      ? arrange({ format, info, photos, notes: template?.notes ?? (photos.length >= 8 ? ['This is my year.', 'My future is exciting.'] : []), stickers: template?.stickers, style })
      : { items: titleBlock(info, { x: f.w * 0.15, y: f.h * 0.32, w: f.w * 0.7, h: Math.min(f.h * 0.36, f.w * 0.4) }), background: palette.bg, pattern: theme.pattern, style }
    const now = Date.now()
    const id = uid()
    await saveProject({
      ...info, id, name: `${info.title} ${info.year}`, format, pages: { [format]: page }, assets,
      categories: DEFAULT_CATEGORIES, createdAt: now, updatedAt: now, thumb: '',
    })
    files.forEach((x) => URL.revokeObjectURL(x.url))
    location.hash = `#/edit/${id}`
  }

  const steps = ['About you', 'Your aesthetic', 'Your pictures']
  return (
    <div className="mx-auto min-h-dvh max-w-3xl px-5 py-6">
      <div className="flex items-center justify-between"><a href="#/" className="font-script text-2xl">Dreamboard ♡</a><a href="#/" className="icon" aria-label="Cancel"><X size={18} /></a></div>
      <p className="mt-6 text-center text-sm font-bold">{steps.map((s, i) => <span key={s} className={`mx-2 ${i === step ? 'text-rose-600' : 'opacity-50'}`}>{i + 1}. {s}</span>)}</p>
      {template && <p className="mt-1 text-center text-sm">Starting from the “{template.name}” template</p>}

      <div className="mt-6 rounded-3xl bg-white p-6 shadow-lg">
        {step === 0 && (
          <>
            <h1 className="font-display text-3xl">Let's make it yours</h1>
            <p className="text-sm">Everything here is optional.</p>
            <label className="label" htmlFor="owner">Your name or nickname</label>
            <input id="owner" className="field" maxLength={30} value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Maya" />
            <label className="label" htmlFor="title">Board title</label>
            <input id="title" className="field" maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="My Vision Board" />
            <span className="label">Year</span>
            <div className="flex flex-wrap items-center gap-2">
              {['2027', '2028'].map((y) => <button key={y} className={`btn ${year === y ? 'on' : ''}`} onClick={() => setYear(y)}>{y}</button>)}
              <input className="field !w-32" aria-label="Custom year" maxLength={10} value={year} onChange={(e) => setYear(e.target.value)} />
            </div>
            <label className="label" htmlFor="subtitle">Subtitle</label>
            <input id="subtitle" className="field" maxLength={70} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Becoming the person I've always dreamed of" />
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="font-display text-3xl">Pick your aesthetic</h1>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {THEMES.map((t) => (
                <button key={t.id} onClick={() => { setThemeId(t.id); setPalette(t.palette) }} className={`cursor-pointer rounded-2xl border p-3 text-sm font-bold ${themeId === t.id ? 'border-rose-400 ring-2 ring-rose-300' : 'border-rose-200'}`} style={{ background: t.palette.bg, color: t.id === 'academia' || t.id === 'luxury' ? '#fff' : t.palette.ink }}>
                  <span className="mb-2 flex justify-center gap-1">{[t.palette.paper, t.palette.card, t.palette.accent, t.palette.ink].map((c, i) => <span key={i} className="h-5 w-5 rounded-full border border-black/10" style={{ background: c }} />)}</span>
                  {t.name}
                </button>
              ))}
            </div>
            <span className="label">Or make a custom theme</span>
            <div className="flex flex-wrap gap-3">
              {(Object.keys(NAMES) as (keyof Palette)[]).map((k) => <label key={k} className="text-center text-xs">{NAMES[k]}<br /><input type="color" aria-label={NAMES[k]} value={palette[k]} onChange={(e) => setPalette({ ...palette, [k]: e.target.value })} /></label>)}
            </div>
            <span className="label">Layout style</span>
            <div className="flex flex-wrap gap-2">
              {([['scrapbook', 'Scrapbook', 'tilted frames with space between'], ['collage', 'Collage', 'pictures and quotes edge to edge']] as const).map(([id, name, hint]) => (
                <button key={id} aria-pressed={style === id} className={`btn ${style === id ? 'on' : ''}`} onClick={() => setStyle(id)}>{name} <span className="opacity-70">{hint}</span></button>
              ))}
            </div>
            <span className="label">Canvas size</span>
            <div className="flex flex-wrap gap-2">{Object.values(FORMATS).map((f) => <button key={f.id} className={`btn ${format === f.id ? 'on' : ''}`} onClick={() => setFormat(f.id)}>{f.name} <span className="opacity-70">{f.hint}</span></button>)}</div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="font-display text-3xl">Add your pictures</h1>
            <p className="text-sm">30 or more makes a lovely board. You can add more later.</p>
            <label className="mt-3 block cursor-pointer rounded-2xl border-2 border-dashed border-rose-300 bg-rose-50 p-8 text-center"
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles([...e.dataTransfer.files]) }}>
              <ImagePlus className="mx-auto" /><b>Choose or drop pictures</b>
              <input type="file" accept="image/*" multiple hidden data-testid="create-files" onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
            </label>
            {files.length > 0 && <p className="mt-2 text-sm font-bold">{files.length} selected. Categories are optional.</p>}
            <div className="mt-2 grid max-h-96 grid-cols-3 gap-2 overflow-auto sm:grid-cols-4">
              {files.map((f, i) => (
                <div key={f.url} className="relative">
                  <img src={f.url} alt={f.file.name} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                  <button className="absolute right-1 top-1 cursor-pointer rounded-full bg-white p-0.5" aria-label={`Remove ${f.file.name}`} onClick={() => { URL.revokeObjectURL(f.url); setFiles(files.filter((_, n) => n !== i)) }}><X size={13} /></button>
                  <select className="w-full text-[10px]" aria-label={`Category for ${f.file.name}`} value={f.category} onChange={(e) => setFiles(files.map((x, n) => (n === i ? { ...x, category: e.target.value } : x)))}>
                    <option value="">No category</option>
                    {DEFAULT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="mt-6 flex justify-between gap-2">
          {step > 0 ? <button className="btn" disabled={!!progress} onClick={() => setStep(step - 1)}>Back</button> : <span />}
          {step < 2
            ? <button className="btn-primary" onClick={() => setStep(step + 1)}>Next</button>
            : <button className="btn-primary" disabled={!!progress} onClick={() => void finish().catch(() => { setProgress(''); alert('Could not save the board. Your browser storage may be full or blocked.') })}>{progress || (files.length ? 'Create my board' : 'Skip pictures for now')}</button>}
        </div>
      </div>
    </div>
  )
}
