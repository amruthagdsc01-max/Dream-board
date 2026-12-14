import type Konva from 'konva'
import { Hand, Maximize, ZoomIn, ZoomOut } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Layer, Line, Stage, Transformer } from 'react-konva'
import { useImages } from '../lib/images'
import { FORMATS } from '../model/presets'
import type { Item } from '../model/types'
import { pageOf, snapshot, useEditor } from '../store/editor'
import { Backdrop, heightOf, ItemNode } from './nodes'

interface Props {
  onFiles: (files: File[], at?: { x: number; y: number }) => void
  onPlaceholder: (id: string) => void
  onAsset: (assetId: string, at: { x: number; y: number }) => void
}

export function EditorCanvas({ onFiles, onPlaceholder, onAsset }: Props) {
  const project = useEditor((s) => s.project)!
  const selected = useEditor((s) => s.selected)
  const { select, patch } = useEditor.getState()
  const format = FORMATS[project.format]
  const page = pageOf(project)
  const images = useImages(page.items)
  const item = page.items.find((i) => i.id === selected)

  const area = useRef<HTMLDivElement>(null)
  const stage = useRef<Konva.Stage>(null)
  const layer = useRef<Konva.Layer>(null)
  const tr = useRef<Konva.Transformer>(null)
  const [fit, setFit] = useState(0.5)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState(false)
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({})
  const [typing, setTyping] = useState<string | null>(null)
  const scale = fit * zoom

  useEffect(() => {
    const el = area.current!
    const measure = () => setFit(Math.max(0.05, Math.min((el.clientWidth - 32) / format.w, (el.clientHeight - 32) / format.h)))
    measure()
    setZoom(1)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [format])

  useEffect(() => {
    const node = selected && !item?.locked && typing !== selected ? layer.current?.findOne(`#${selected}`) : null
    tr.current?.nodes(node ? [node] : [])
  }, [selected, page, images, item?.locked, typing])

  useEffect(() => {
    snapshot.take = () => {
      const s = stage.current
      if (!s) return ''
      const ui = s.findOne('.ui')!
      ui.hide()
      const url = s.toDataURL({ pixelRatio: 360 / Math.max(s.width(), s.height()), mimeType: 'image/jpeg', quality: 0.75 })
      ui.show()
      return url
    }
    return () => { snapshot.take = undefined }
  }, [])

  // a board that has never been saved from the canvas gets its home-page preview
  useEffect(() => {
    if (project.thumb) return
    const t = setTimeout(() => void useEditor.getState().save(), 900)
    return () => clearTimeout(t)
  }, [project.thumb, images])

  // zoom with ctrl+wheel / trackpad pinch, pinch on touch screens, hold space to pan
  useEffect(() => {
    const el = area.current!
    const clamp = (z: number) => Math.min(8, Math.max(0.3, z))
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      setZoom((z) => clamp(z * Math.exp(-e.deltaY / 300)))
    }
    let pinch = 0
    const gap = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const touch = (e: TouchEvent) => {
      if (e.touches.length !== 2) { pinch = 0; return }
      e.preventDefault()
      stage.current?.find('.item').forEach((n) => n.isDragging() && n.stopDrag())
      const d = gap(e.touches)
      if (pinch) setZoom((z) => clamp((z * d) / pinch))
      pinch = d
    }
    const space = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || /INPUT|TEXTAREA|SELECT|BUTTON/.test((e.target as HTMLElement).tagName)) return
      e.preventDefault()
      setPan(e.type === 'keydown')
    }
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('touchmove', touch, { passive: false })
    el.addEventListener('touchend', touch)
    window.addEventListener('keydown', space)
    window.addEventListener('keyup', space)
    return () => {
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('touchmove', touch)
      el.removeEventListener('touchend', touch)
      window.removeEventListener('keydown', space)
      window.removeEventListener('keyup', space)
    }
  }, [])

  const drag = useRef<{ x: number; y: number } | null>(null)
  const panning = {
    onPointerDown: (e: React.PointerEvent) => { if (pan) { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId) } },
    onPointerMove: (e: React.PointerEvent) => {
      if (!drag.current) return
      area.current!.scrollBy(drag.current.x - e.clientX, drag.current.y - e.clientY)
      drag.current = { x: e.clientX, y: e.clientY }
    },
    onPointerUp: () => { drag.current = null },
  }

  /** Snap the dragged element's centre and edges to the page and its neighbours. */
  const snap = useCallback((node: Konva.Node, it: Item) => {
    const h = heightOf(it)
    const near = 7 / scale
    const find = (mine: number[], targets: number[]) => {
      for (const m of mine) for (const t of targets) if (Math.abs(m - t) < near) return { shift: t - m, at: t }
    }
    const others = page.items.filter((o) => o.id !== it.id)
    const x = find([node.x(), node.x() - it.w / 2, node.x() + it.w / 2], [format.w / 2, 0, format.w, ...others.flatMap((o) => [o.x + o.w / 2, o.x, o.x + o.w])])
    const y = find([node.y(), node.y() - h / 2, node.y() + h / 2], [format.h / 2, 0, format.h, ...others.flatMap((o) => [o.y + o.h / 2, o.y, o.y + o.h])])
    if (x) node.x(node.x() + x.shift)
    if (y) node.y(node.y() + y.shift)
    setGuides({ x: x?.at, y: y?.at })
  }, [page, scale, format])

  const finish = (it: Item, e: Konva.KonvaEventObject<Event>) => {
    const n = e.target
    const sx = n.scaleX(), sy = n.scaleY()
    n.scale({ x: 1, y: 1 })
    setGuides({})
    const w = it.w * sx, h = heightOf(it) * sy
    const change: Partial<Item> = { x: n.x() - w / 2, y: n.y() - h / 2, w, h, rotation: n.rotation() }
    if (it.type === 'text' && it.text.trim() && Math.abs(sy - 1) > 0.001) Object.assign(change, { size: it.size * sy, spacing: it.spacing * sy, box: it.box && it.box * sy })
    patch(it.id, change)
  }

  const handlers = (it: Item): Konva.NodeConfig => ({
    draggable: !it.locked && !pan,
    onPointerDown: () => { if (!pan) select(it.id) },
    onClick: () => { if (it.type === 'photo' && !it.assetId) onPlaceholder(it.id) },
    onTap: () => { if (it.type === 'photo' && !it.assetId) onPlaceholder(it.id) },
    onDblClick: () => { if (it.type === 'text' && !it.locked && it.text.trim()) setTyping(it.id) },
    onDblTap: () => { if (it.type === 'text' && !it.locked && it.text.trim()) setTyping(it.id) },
    onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => snap(e.target, it),
    onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => finish(it, e),
    onTransformEnd: (e: Konva.KonvaEventObject<Event>) => finish(it, e),
  })

  const editing = page.items.find((i) => i.id === typing)
  const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-[#f3e9ec]">
      <div ref={area} className={`absolute inset-0 flex overflow-auto p-4 ${pan ? 'cursor-grab' : ''}`} {...panning}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const box = stage.current!.container().getBoundingClientRect()
          const at = { x: (e.clientX - box.left) / scale, y: (e.clientY - box.top) / scale }
          const asset = e.dataTransfer.getData('text/asset')
          if (asset) onAsset(asset, at)
          else onFiles([...e.dataTransfer.files], at)
        }}>
        <div className="relative m-auto shadow-[0_12px_48px_rgba(120,50,80,.22)]" style={{ touchAction: 'none', pointerEvents: pan ? 'none' : 'auto' }} data-testid="canvas">
          <Stage ref={stage} width={format.w * scale} height={format.h * scale} scaleX={scale} scaleY={scale}
            onPointerDown={(e) => { if (e.target === e.target.getStage()) { select(null); setTyping(null) } }}>
            <Backdrop format={format} page={page} />
            <Layer ref={layer}>{page.items.map((i) => <ItemNode key={i.id} item={i} images={images} handlers={{ ...handlers(i), visible: i.id !== typing }} />)}</Layer>
            <Layer name="ui">
              {guides.x !== undefined && <Line points={[guides.x, 0, guides.x, format.h]} stroke="#e0407a" strokeWidth={1.5 / scale} dash={[8, 6]} listening={false} />}
              {guides.y !== undefined && <Line points={[0, guides.y, format.w, guides.y]} stroke="#e0407a" strokeWidth={1.5 / scale} dash={[8, 6]} listening={false} />}
              <Transformer ref={tr} rotateEnabled flipEnabled={false} keepRatio={item?.type !== 'photo'} shiftBehavior="inverted"
                enabledAnchors={item?.type === 'photo' ? [...corners, 'middle-left', 'middle-right', 'top-center', 'bottom-center'] : item?.type === 'text' ? [...corners, 'middle-left', 'middle-right'] : corners}
                rotationSnaps={[0, 90, 180, 270]} borderStroke="#c0527a" anchorStroke="#c0527a" anchorCornerRadius={8}
                anchorSize={matchMedia('(pointer: coarse)').matches ? 22 : 11}
                boundBoxFunc={(a, b) => (b.width < 12 || b.height < 10 ? a : b)} />
            </Layer>
          </Stage>
          {editing?.type === 'text' && (
            <textarea autoFocus aria-label="Edit text on canvas" defaultValue={editing.text}
              onBlur={(e) => { patch(editing.id, { text: e.target.value || ' ' }); setTyping(null) }}
              onKeyDown={(e) => { if (e.key === 'Escape') e.currentTarget.blur() }}
              className="absolute resize-none overflow-hidden rounded border-2 border-rose-400 bg-white/95 outline-none"
              style={{ left: editing.x * scale, top: editing.y * scale, width: editing.w * scale, height: heightOf(editing) * scale + 16, fontFamily: editing.font, fontSize: Math.max(12, editing.size * scale), lineHeight: editing.lineHeight, textAlign: editing.align, color: '#4a2533' }} />
          )}
        </div>
      </div>
      <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-white/90 p-1 shadow">
        <button className="icon" title="Zoom out" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.3, z / 1.25))}><ZoomOut size={16} /></button>
        <span className="w-11 text-center text-xs font-bold">{Math.round(zoom * 100)}%</span>
        <button className="icon" title="Zoom in" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(8, z * 1.25))}><ZoomIn size={16} /></button>
        <button className="icon" title="Fit to screen" aria-label="Fit to screen" onClick={() => setZoom(1)}><Maximize size={16} /></button>
        <button className={`icon ${pan ? 'on' : ''}`} title="Move around (or hold Space)" aria-label="Pan" aria-pressed={pan} onClick={() => setPan((p) => !p)}><Hand size={16} /></button>
      </div>
    </div>
  )
}
