import type Konva from 'konva'
import { createRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Layer, Stage } from 'react-konva'
import { Backdrop, ItemNode } from '../canvas/nodes'
import { FORMATS } from '../model/presets'
import type { FormatId, Page } from '../model/types'
import { decode, loadImages } from './images'
import { loadAsset } from './storage'

export type FileKind = 'png' | 'jpg' | 'pdf'

/** Draw a page off screen at any size, using original pictures where the preview is too small. */
export async function renderPage(page: Page, formatId: FormatId, width: number, watermark: boolean): Promise<HTMLCanvasElement> {
  const format = FORMATS[formatId]
  const ratio = width / format.w
  const items = page.items.filter((i) => !(i.type === 'photo' && !i.assetId))
  const images = await loadImages(items)
  const temporary: string[] = []
  for (const i of items) {
    if (i.type !== 'photo') continue
    const preview = images.get(i.assetId)
    if (!preview || preview.width >= i.w * i.zoom * ratio * 0.9) continue
    const stored = await loadAsset(i.assetId)
    if (!stored) continue
    const url = URL.createObjectURL(stored.original)
    temporary.push(url)
    const full = await decode(url)
    if (full) images.set(i.assetId, full)
  }

  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-100000px;top:0'
  document.body.append(host)
  const root = createRoot(host)
  const stage = createRef<Konva.Stage>()
  try {
    root.render(
      <Stage ref={stage} width={format.w} height={format.h}>
        <Backdrop format={format} page={page} />
        <Layer>{items.map((i) => <ItemNode key={i.id} item={i} images={images} />)}</Layer>
      </Stage>,
    )
    for (let n = 0; n < 100 && !(stage.current && stage.current.find('.item').length === items.length); n++) await new Promise((r) => setTimeout(r, 30))
    if (!stage.current) throw new Error('Could not draw the board.')
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width)
    canvas.height = Math.round(format.h * ratio)
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(stage.current.toCanvas({ pixelRatio: ratio }), 0, 0, canvas.width, canvas.height)
    if (watermark) {
      const size = Math.round(Math.min(canvas.width, canvas.height) * 0.016)
      ctx.font = `700 ${size}px Quicksand`
      ctx.textAlign = 'right'
      ctx.lineWidth = size / 4
      ctx.strokeStyle = 'rgba(255,255,255,.85)'
      ctx.fillStyle = '#7a3b50'
      const at = [canvas.width - size, canvas.height - size] as const
      ctx.strokeText('made with Dreamboard ♡', ...at)
      ctx.fillText('made with Dreamboard ♡', ...at)
    }
    return canvas
  } finally {
    root.unmount()
    host.remove()
    temporary.forEach(URL.revokeObjectURL)
  }
}

export async function makeFile(page: Page, formatId: FormatId, kind: FileKind, name: string, watermark: boolean) {
  const format = FORMATS[formatId]
  const canvas = await renderPage(page, formatId, format.px[0], watermark)
  const filename = `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'vision-board'}-${formatId}.${kind}`
  if (kind === 'pdf') {
    const { jsPDF } = await import('jspdf')
    const mm = format.mm ?? [format.w * 0.2646, format.h * 0.2646]
    const pdf = new jsPDF({ unit: 'mm', format: mm, orientation: mm[0] > mm[1] ? 'landscape' : 'portrait', compress: true })
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, mm[0], mm[1])
    return new File([pdf.output('blob')], filename, { type: 'application/pdf' })
  }
  const type = kind === 'jpg' ? 'image/jpeg' : 'image/png'
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, 0.95))
  if (!blob) throw new Error('This device ran out of memory. Try JPG or a smaller size.')
  return new File([blob], filename, { type })
}

export function download(file: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 20_000)
}
