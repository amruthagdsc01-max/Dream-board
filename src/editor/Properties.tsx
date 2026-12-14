import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Copy, Lock, RefreshCw, Trash2, Unlock } from 'lucide-react'
import { uid } from '../lib/items'
import type { FrameStyle, Item } from '../model/types'
import { pageOf, useEditor } from '../store/editor'

export const FONTS = ['Playfair Display', 'Cormorant Garamond', 'Caveat', 'Dancing Script', 'Quicksand']
const FRAMES: [FrameStyle, string][] = [['polaroid', 'Polaroid'], ['rounded', 'Rounded'], ['plain', 'Plain'], ['tape', 'Washi tape'], ['circle', 'Circle'], ['flush', 'Edge to edge']]

export function duplicate(id: string) {
  const { project, edit, select } = useEditor.getState()
  const item = project && pageOf(project).items.find((i) => i.id === id)
  if (!item) return
  const copy = { ...item, id: uid(), x: item.x + 24, y: item.y + 24, locked: false }
  edit((p) => ({ ...p, items: [...p.items, copy] }))
  select(copy.id)
}

export function remove(id: string) {
  const { project, edit, select } = useEditor.getState()
  if (!project || pageOf(project).items.find((i) => i.id === id)?.locked) return
  edit((p) => ({ ...p, items: p.items.filter((i) => i.id !== id) }))
  select(null)
}

function order(id: string, where: 'front' | 'back' | 'up' | 'down') {
  useEditor.getState().edit((p) => {
    const items = [...p.items]
    const at = items.findIndex((i) => i.id === id)
    const [item] = items.splice(at, 1)
    items.splice(where === 'front' ? items.length : where === 'back' ? 0 : where === 'up' ? Math.min(items.length, at + 1) : Math.max(0, at - 1), 0, item)
    return { ...p, items }
  })
}

function Range({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <label className="mt-2 block text-xs font-bold">
      {label}
      <input type="range" aria-label={label} className="block w-full accent-rose-500" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

export function Properties({ item, onReplace }: { item: Item; onReplace: (id: string) => void }) {
  const patch = useEditor((s) => s.patch)
  const set = (change: Partial<Item>, tag?: string) => patch(item.id, change, tag)
  const num = (label: string, key: 'x' | 'y' | 'w' | 'h' | 'rotation') => (
    <label className="text-[11px] font-bold">
      {label}
      <input type="number" aria-label={label} className="field" disabled={item.locked} value={Math.round(item[key])}
        onChange={(e) => e.target.value !== '' && set({ [key]: key === 'w' || key === 'h' ? Math.max(10, Number(e.target.value)) : Number(e.target.value) }, key)} />
    </label>
  )
  return (
    <div>
      <div className="flex flex-wrap gap-1">
        <button className="btn" onClick={() => duplicate(item.id)}><Copy size={13} />Duplicate</button>
        <button className="btn" disabled={item.locked} onClick={() => remove(item.id)}><Trash2 size={13} />Delete</button>
        <button className={`btn ${item.locked ? 'on' : ''}`} onClick={() => set({ locked: !item.locked })}>{item.locked ? <Lock size={13} /> : <Unlock size={13} />}{item.locked ? 'Locked' : 'Lock'}</button>
      </div>
      <span className="label">Layer</span>
      <div className="flex gap-1">
        <button className="icon" title="Bring to front" aria-label="Bring to front" onClick={() => order(item.id, 'front')}><ArrowUpToLine size={16} /></button>
        <button className="icon" title="Bring forward" aria-label="Bring forward" onClick={() => order(item.id, 'up')}><ArrowUp size={16} /></button>
        <button className="icon" title="Send backward" aria-label="Send backward" onClick={() => order(item.id, 'down')}><ArrowDown size={16} /></button>
        <button className="icon" title="Send to back" aria-label="Send to back" onClick={() => order(item.id, 'back')}><ArrowDownToLine size={16} /></button>
      </div>

      {item.type === 'photo' && (
        <>
          <span className="label">Frame</span>
          <div className="flex flex-wrap gap-1">{FRAMES.map(([f, name]) => <button key={f} className={`btn ${item.frame === f ? 'on' : ''}`} onClick={() => set({ frame: f })}>{name}</button>)}</div>
          <Range label="Border" value={item.border} min={0} max={30} onChange={(border) => set({ border }, 'border')} />
          {item.border > 0 && <input type="color" aria-label="Border colour" value={item.borderColor} onChange={(e) => set({ borderColor: e.target.value }, 'bc')} />}
          <span className="label">Crop</span>
          <Range label="Crop zoom" value={item.zoom} min={1} max={4} step={0.05} onChange={(zoom) => set({ zoom }, 'zoom')} />
          <Range label="Crop left and right" value={item.fx} min={0} max={1} step={0.01} onChange={(fx) => set({ fx }, 'fx')} />
          <Range label="Crop up and down" value={item.fy} min={0} max={1} step={0.01} onChange={(fy) => set({ fy }, 'fy')} />
          <button className="btn mt-1" onClick={() => set({ zoom: 1, fx: 0.5, fy: 0.35 })}>Reset crop</button>
          <span className="label">Caption</span>
          <input className="field" aria-label="Caption" value={item.caption} placeholder="Write a little note…" onChange={(e) => set({ caption: e.target.value }, 'caption')} />
          <button className="btn mt-2" onClick={() => onReplace(item.id)}><RefreshCw size={13} />{item.assetId ? 'Replace picture' : 'Add picture'}</button>
        </>
      )}

      {item.type === 'text' && (
        <>
          <span className="label">Words</span>
          <textarea className="field" rows={3} aria-label="Words" value={item.text} onChange={(e) => set({ text: e.target.value }, 'text')} />
          <select className="field mt-1" aria-label="Font" value={item.font} onChange={(e) => set({ font: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select>
          <Range label="Font size" value={item.size} min={8} max={300} onChange={(size) => set({ size }, 'size')} />
          <Range label="Letter spacing" value={item.spacing} min={-2} max={30} step={0.5} onChange={(spacing) => set({ spacing }, 'spacing')} />
          <Range label="Line spacing" value={item.lineHeight} min={0.8} max={2} step={0.05} onChange={(lineHeight) => set({ lineHeight }, 'lh')} />
          <div className="mt-2 flex flex-wrap gap-1">
            <button className={`btn ${item.bold ? 'on' : ''}`} aria-pressed={item.bold} onClick={() => set({ bold: !item.bold })}><b>Bold</b></button>
            <button className={`btn ${item.italic ? 'on' : ''}`} aria-pressed={item.italic} onClick={() => set({ italic: !item.italic })}><i>Italic</i></button>
            {(['left', 'center', 'right'] as const).map((a) => <button key={a} className={`btn capitalize ${item.align === a ? 'on' : ''}`} onClick={() => set({ align: a })}>{a}</button>)}
          </div>
          <div className="mt-2 flex items-center gap-3 text-xs font-bold">
            <label>Colour <input type="color" aria-label="Font colour" value={item.color} onChange={(e) => set({ color: e.target.value }, 'color')} /></label>
            <label>Paper <input type="color" aria-label="Paper colour" value={item.paper || '#ffffff'} onChange={(e) => set({ paper: e.target.value }, 'paper')} /></label>
            {item.paper && <button className="underline" onClick={() => set({ paper: '' })}>no paper</button>}
          </div>
        </>
      )}

      <span className="label">Look</span>
      <Range label="Opacity" value={item.opacity} min={0.1} max={1} step={0.05} onChange={(opacity) => set({ opacity }, 'opacity')} />
      <label className="mt-1 flex items-center gap-2 text-xs font-bold"><input type="checkbox" className="accent-rose-500" checked={item.shadow} onChange={(e) => set({ shadow: e.target.checked })} />Soft shadow</label>
      <span className="label">Position and size</span>
      <div className="grid grid-cols-2 gap-1">{num('X', 'x')}{num('Y', 'y')}{num('Width', 'w')}{num('Height', 'h')}{num('Rotation', 'rotation')}</div>
    </div>
  )
}
