import { FORMATS, themeById } from '../model/presets'
import type { BoardInfo, FormatId, Item, LayoutStyle, Page, PhotoItem, Project } from '../model/types'
import { collage, extras } from './collage'
import { photo, sticker, text } from './items'

interface Rect { x: number; y: number; w: number; h: number }
interface Cell { weight: number; aspect: number; assetId?: string; note?: string }

function random(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
}

/** Recursively cut a rectangle into one cell per entry, area proportional to weight. */
function slice(cells: Cell[], r: Rect, out: [Cell, Rect][]) {
  if (!cells.length) return
  if (cells.length === 1) { out.push([cells[0], r]); return }
  const total = cells.reduce((s, c) => s + c.weight, 0)
  let i = 0, sum = 0
  while (i < cells.length - 1 && sum + cells[i].weight / 2 < total / 2) sum += cells[i++].weight
  if (!i) sum = cells[i++].weight
  const k = sum / total
  if (r.w > r.h * 0.95) {
    slice(cells.slice(0, i), { ...r, w: r.w * k }, out)
    slice(cells.slice(i), { ...r, x: r.x + r.w * k, w: r.w * (1 - k) }, out)
  } else {
    slice(cells.slice(0, i), { ...r, h: r.h * k }, out)
    slice(cells.slice(i), { ...r, y: r.y + r.h * k, h: r.h * (1 - k) }, out)
  }
}

export function titleBlock(info: BoardInfo, r: Rect): Item[] {
  const theme = themeById(info.themeId)
  const { card, accent, ink } = info.palette
  // words on a dark card must stay readable
  const onCard = isDark(card) ? '#ffffff' : ink
  const u = Math.min(r.w / 600, r.h / 340)
  const x = r.x + (r.w - 600 * u) / 2
  const y = r.y + (r.h - 340 * u) / 2
  const line = (value: string, top: number, size: number, extra: Parameters<typeof text>[0] extends infer P ? Partial<P> : never) =>
    text({ x: x + 20 * u, y: y + top * u, w: 560 * u, text: value, size: size * u, color: onCard, ...extra })
  const out: Item[] = [
    text({ x, y, w: 600 * u, text: ' ', size: 340 * u / 1.98, paper: card, shadow: true }),
    line(`Dear ${info.year},`, 28, 40, { font: theme.heading }),
    line(info.title || 'My Vision Board', 84, info.title.length > 16 ? 56 : 76, { font: theme.script, bold: true, color: isDark(card) ? '#ffffff' : accent }),
  ]
  if (info.owner) out.push(line(info.owner.toUpperCase(), 232, 30, { font: 'Quicksand', bold: true, spacing: 8 * u }))
  if (info.subtitle) out.push(line(info.subtitle, 280, 27, { font: 'Caveat' }))
  return out.map((i) => ({ ...i, part: 'title' as const }))
}

export function isDark(hex: string) {
  const v = parseInt(hex.slice(1), 16)
  return ((v >> 16) * 299 + ((v >> 8) & 255) * 587 + (v & 255) * 114) / 1000 < 130
}

export interface ArrangeInput {
  format: FormatId
  info: BoardInfo
  /** photos in order; assetId '' makes an empty placeholder */
  photos: { assetId: string; aspect: number; from?: PhotoItem }[]
  notes: string[]
  stickers?: string[]
  seed?: number
  style?: LayoutStyle
}

/** A freeform scrapbook: a few hero pictures, many medium and small ones, notes between, title in the middle. */
export function arrange(input: ArrangeInput): Page {
  if (input.style === 'collage' && input.photos.length) return collage(input)
  const { format, info, photos, notes, stickers, seed = 3 } = input
  const { w: W, h: H } = FORMATS[format]
  const theme = themeById(info.themeId)
  const rnd = random(seed)
  const m = Math.min(W, H) * 0.025
  const top = format === 'phone' ? H * 0.16 : m
  const area: Rect = { x: m, y: top, w: W - m * 2, h: H - top - m }
  const tw = format === 'laptop' || format === 'a3' ? area.w * 0.34 : area.w * 0.64
  const th = tw * 0.57
  const title: Rect = { x: area.x + (area.w - tw) / 2, y: area.y + (area.h - th) * 0.45, w: tw, h: th }

  const heroes = Math.max(1, Math.round(photos.length / 9))
  const cells: Cell[] = photos.map((p, i) => ({ ...p, weight: i < heroes ? 2.8 : i % 3 === 0 ? 1 : 1.6 }))
  notes.forEach((note) => cells.push({ note, weight: 1.1, aspect: 1.4 }))
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[cells[i], cells[j]] = [cells[j], cells[i]]
  }

  // the space around the title card, each part receiving a share by area
  const regions: Rect[] = [
    { x: area.x, y: area.y, w: area.w, h: title.y - area.y },
    { x: area.x, y: title.y, w: title.x - area.x, h: title.h },
    { x: title.x + title.w, y: title.y, w: area.x + area.w - title.x - title.w, h: title.h },
    { x: area.x, y: title.y + title.h, w: area.w, h: area.y + area.h - title.y - title.h },
  ]
  const free = regions.reduce((s, r) => s + r.w * r.h, 0)
  const total = cells.reduce((s, c) => s + c.weight, 0)
  const placed: [Cell, Rect][] = []
  let next = 0, used = 0, seen = 0
  regions.forEach((r, i) => {
    seen += r.w * r.h
    const start = next
    while (next < cells.length && (i === regions.length - 1 || used + cells[next].weight / 2 <= (total * seen) / free)) used += cells[next++].weight
    slice(cells.slice(start, next), r, placed)
  })

  const items: Item[] = []
  for (const [cell, r] of placed) {
    const rotation = (rnd() - 0.5) * 9
    if (cell.note !== undefined) {
      const w = Math.min(r.w * 0.96, r.h * 2.2)
      let size = Math.max(Math.min(W, H) * 0.028, w * 0.13)
      const make = () => text({ x: r.x + (r.w - w) / 2, y: r.y, w, text: cell.note!, size, color: info.palette.ink, paper: info.palette.paper, tape: true, rotation, shadow: true })
      let note = make()
      while (note.h > r.h * 0.95 && size > 10) { size *= 0.9; note = make() }
      note.y = r.y + (r.h - note.h) / 2
      items.push(note)
      continue
    }
    // photo keeps its own shape and overlaps its neighbours a touch
    const frame = (['polaroid', 'polaroid', 'rounded', 'tape', 'plain'] as const)[Math.floor(rnd() * 5)]
    const pad = frame === 'polaroid' || frame === 'tape' ? 0.1 : 0
    // fill the cell, following the picture's own shape closely (cover-crop, never stretched)
    const own = Math.min(1.7, Math.max(0.6, cell.aspect))
    const shape = Math.min(own * 1.35, Math.max(own * 0.74, r.w / (r.h - r.w * pad)))
    const w = Math.min(r.w * 1.05, (r.h * 1.05 * shape) / (1 + pad * shape))
    const h = w / shape + w * pad
    items.push(photo({ assetId: cell.assetId ?? '', frame, x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h, rotation }))
  }

  const size = Math.min(W, H) * 0.07
  const decor = stickers ?? theme.decor
  const corners: [number, number][] = [
    [title.x - size * 0.5, title.y - size * 0.4], [title.x + title.w - size * 0.6, title.y - size * 0.5],
    [title.x + title.w - size * 0.5, title.y + title.h - size * 0.5], [title.x - size * 0.6, title.y + title.h - size * 0.6],
    [W * 0.06, H * (format === 'phone' ? 0.07 : 0.08)], [W * 0.86, H * (format === 'phone' ? 0.09 : 0.84)],
  ]
  items.push(...titleBlock(info, title))
  corners.forEach(([x, y], i) => { if (decor.length) items.push({ ...sticker(decor[i % decor.length], x, y, size, (rnd() - 0.5) * 30), part: 'deco' }) })
  return { items, background: info.palette.bg, pattern: theme.pattern, style: 'scrapbook' }
}

/** Carry a design to another canvas size: same elements, relative positions, nothing lost. */
export function adapt(page: Page, from: FormatId, to: FormatId): Page {
  const a = FORMATS[from], b = FORMATS[to]
  const sx = b.w / a.w, sy = b.h / a.h
  const k = Math.min(Math.sqrt(sx * sy), sx * 1.25, sy * 1.25)
  return {
    ...page,
    items: page.items.map((i) => {
      const w = i.w * k, h = i.h * k
      const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max))
      const x = clamp((i.x + i.w / 2) * sx - w / 2, b.w - w)
      const y = clamp((i.y + i.h / 2) * sy - h / 2, b.h - h)
      return i.type === 'text' ? { ...i, id: i.id, x, y, w, h, size: i.size * k, spacing: i.spacing * k } : { ...i, x, y, w, h }
    }),
  }
}

/** The same board on another canvas size. A collage is re-tiled, so it still reaches every edge. */
export function convert(project: Project, page: Page, to: FormatId): Page {
  if (page.style !== 'collage') return adapt(page, project.format, to)
  const assets = new Map(project.assets.map((a) => [a.id, a]))
  const photos = page.items.flatMap((i) => {
    if (i.type !== 'photo') return []
    const a = assets.get(i.assetId)
    return [{ assetId: i.assetId, aspect: a ? a.w / a.h : 0.75, from: i }]
  })
  if (!photos.length) return adapt(page, project.format, to)
  const notes = page.items.flatMap((i) => (i.type === 'text' && i.box && !i.part ? [i.text] : []))
  const next = collage({ format: to, info: project, photos, notes })

  // the title keeps any edits: move it as one group onto the new card
  const old = page.items.filter((i) => i.part === 'title')
  const from = old[0], onto = next.items.find((i) => i.part === 'title')!
  const title = old.map((i) => {
    const k = onto.w / from.w
    const moved = { ...i, x: onto.x + (i.x - from.x) * k, y: onto.y + (i.y - from.y) * k, w: i.w * k, h: i.h * k }
    return moved.type === 'text' ? { ...moved, size: moved.size * k, spacing: moved.spacing * k, box: moved.box && moved.box * k } : moved
  })
  const kept = adapt({ ...page, items: extras(page) }, project.format, to).items
  return { ...next, items: [...next.items.filter((i) => i.part !== 'title'), ...title, ...kept] }
}
