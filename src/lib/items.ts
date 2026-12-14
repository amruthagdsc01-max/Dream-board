import { stickerById } from '../model/stickers'
import type { PhotoItem, StickerItem, TextItem } from '../model/types'

let n = 0
export const uid = () => `${Date.now().toString(36)}-${(n++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`

const base = { rotation: 0, opacity: 1, locked: false, shadow: true }

export const photo = (o: Partial<PhotoItem> & { x: number; y: number; w: number; h: number }): PhotoItem => ({
  ...base, id: uid(), type: 'photo', assetId: '', frame: 'polaroid', border: 0, borderColor: '#ffffff', zoom: 1, fx: 0.5, fy: 0.35, caption: '', ...o,
})

const ctx = document.createElement('canvas').getContext('2d')!
export function textHeight(t: TextItem) {
  ctx.font = `${t.italic ? 'italic ' : ''}${t.bold ? 700 : 500} ${t.size}px "${t.font}"`
  const pad = t.paper ? t.size * 0.4 : 0
  const max = t.w - pad * 2
  const width = (s: string) => ctx.measureText(s).width + s.length * t.spacing
  let lines = 0
  for (const para of t.text.split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && width(next) > max) { lines++; line = word } else line = next
    }
    lines += Math.max(1, Math.ceil(width(line) / Math.max(1, max)))
  }
  return Math.max(t.box ?? 0, lines * t.size * t.lineHeight + pad * 2)
}

export function text(o: Partial<TextItem> & { x: number; y: number; w: number; text: string; size: number }): TextItem {
  const item: TextItem = {
    ...base, shadow: false, id: uid(), type: 'text', h: 0, font: 'Caveat', color: '#6B3A4C', align: 'center', bold: false,
    italic: false, spacing: 0, lineHeight: 1.18, paper: '', tape: false, ...o,
  }
  item.h = textHeight(item)
  return item
}

export function sticker(kind: string, x: number, y: number, size: number, rotation = 0): StickerItem {
  const ratio = stickerById.get(kind)?.ratio ?? 1
  const w = ratio > 1.5 ? size * 1.8 : size
  return { ...base, shadow: false, id: uid(), type: 'sticker', kind, x, y, w, h: w / ratio, rotation }
}
