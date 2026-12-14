import { AFFIRMATIONS, FORMATS, themeById } from '../model/presets'
import type { Item, Page } from '../model/types'
import { isDark, titleBlock, type ArrangeInput } from './arrange'
import { photo, sticker, text, textHeight } from './items'

interface Tile { ratio: number; photo?: ArrangeInput['photos'][number]; quote?: string }
interface Segment { x: number; y: number; h: number; tiles: Tile[]; used: number }

function shuffled<T>(list: T[], rnd: () => number) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Move or swap tiles between segments while that brings them closer to their natural height. */
function balance(segments: Segment[], cw: number) {
  const off = (s: Segment, used: number) => (used - s.h / cw) ** 2 / (s.h / cw)
  for (let pass = 0; pass < 40; pass++) {
    let improved = false
    for (const a of segments)
      for (const b of segments) {
        if (a === b) continue
        for (const x of [...a.tiles])
          for (const y of [undefined, ...b.tiles]) {
            if (!a.tiles.includes(x) || (y && !b.tiles.includes(y)) || (!y && a.tiles.length < 2)) continue
            const delta = x.ratio - (y?.ratio ?? 0)
            if (off(a, a.used - delta) + off(b, b.used + delta) >= off(a, a.used) + off(b, b.used) - 1e-6) continue
            a.tiles.splice(a.tiles.indexOf(x), 1, ...(y ? [y] : []))
            if (y) b.tiles.splice(b.tiles.indexOf(y), 1, x)
            else b.tiles.push(x)
            a.used -= delta
            b.used += delta
            improved = true
          }
      }
    if (!improved) break
  }
}

/** Edge-to-edge collage: every picture and a few affirmations as tiles, the title card in the middle. */
export function collage({ format, info, photos, notes, stickers, seed = 3 }: ArrangeInput): Page {
  const { w: W, h: H } = FORMATS[format]
  const theme = themeById(info.themeId)
  const { bg, paper, accent, ink } = info.palette
  let state = seed
  const rnd = () => (state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296

  const wanted = Math.max(2, Math.round(photos.length / 5))
  const spare = Object.values(AFFIRMATIONS).flat().filter((a) => !notes.includes(a))
  const words = [...notes, ...shuffled(spare, rnd).slice(0, Math.max(0, wanted - notes.length))]
  const tiles: Tile[] = [
    ...photos.map((p) => ({ photo: p, ratio: Math.min(1.6, Math.max(0.65, 1 / p.aspect)) })),
    ...words.map((quote, i) => ({ quote, ratio: i % 3 === 0 ? 1.1 : 0.85 })),
  ]

  // column count that needs the least cropping
  const share = format === 'laptop' || format === 'a3' ? 0.34 : 0.62
  const units = tiles.reduce((s, t) => s + t.ratio, 0)
  const cols = Math.max(2, Math.round(Math.sqrt((units * W) / H / (1 - share * share * 0.57 * (W / H)))))
  const cardCols = Math.min(cols, Math.max(2, Math.round(cols * share)))
  const cw = W / cols
  const first = Math.floor((cols - cardCols) / 2)
  const cardH = Math.round(cardCols * cw * 0.57)
  const card = { x: first * cw, y: Math.round((H - cardH) * (format === 'phone' ? 0.5 : 0.45)), w: cardCols * cw, h: cardH }

  const segments: Segment[] = []
  for (let c = 0; c < cols; c++) {
    const parts = c >= first && c < first + cardCols ? [[0, card.y], [card.y + card.h, H - card.y - card.h]] : [[0, H]]
    for (const [y, h] of parts) segments.push({ x: c * cw, y, h, tiles: [], used: 0 })
  }
  // no holes: with very few pictures, words fill the rest
  for (let i = 0; tiles.length < segments.length; i++) tiles.push({ quote: spare[i % spare.length], ratio: 1 })

  // tallest tiles first, each into the segment with the most room left
  for (const t of shuffled(tiles, rnd).sort((a, b) => b.ratio - a.ratio)) {
    const room = (s: Segment) => (s.tiles.length ? 0 : 1000) + s.h / cw - s.used
    const open = t.quote === undefined ? segments : segments.filter((s) => !s.tiles.some((x) => x.quote !== undefined))
    const best = (open.length ? open : segments).reduce((a, b) => (room(b) > room(a) ? b : a))
    best.tiles.push(t)
    best.used += t.ratio
  }
  balance(segments, cw)

  const items: Item[] = []
  let quotes = 0
  for (const s of segments) {
    let order = shuffled(s.tiles, rnd)
    // keep words out from under the phone clock
    if (format === 'phone' && s.y === 0) order = order.sort((a, b) => Number(a.quote !== undefined) - Number(b.quote !== undefined))
    let y = s.y
    for (const t of order) {
      const h = (t.ratio / s.used) * s.h
      const box = { x: s.x, y, w: cw, h }
      if (t.photo) {
        const { from, assetId } = t.photo
        const look = { frame: 'flush' as const, shadow: false, rotation: 0, ...box }
        items.push(from ? { ...from, ...look } : photo({ assetId, ...look }))
      } else {
        const dark = quotes++ % 2 === 0
        const value = t.quote!.replace(/\.$/, '')
        const longest = Math.max(...value.split(/\s+/).map((w) => w.length))
        const quote = text({
          x: s.x, y, w: cw, box: h, text: value, size: Math.min(cw * 0.14, (cw * 0.82) / (longest * 0.55)),
          font: theme.heading, color: dark ? paper : ink, paper: dark ? ink : paper,
        })
        while (quote.size > 8 && textHeight({ ...quote, box: 0 }) > h) quote.size *= 0.94
        items.push(quote)
      }
      y += h
    }
  }

  const heading = titleBlock(info, card)
  Object.assign(heading[0], { ...card, box: card.h })
  items.push(...heading)

  // labels and stickers sit on pictures: nudge each to the nearest spot clear of words
  const taken = [card, ...items.filter((i) => i.type === 'text' && i.box).map((i) => ({ x: i.x, y: i.y, w: i.w, h: i.h }))]
  const place = (x: number, y: number, w: number, h: number) => {
    const clear = (px: number, py: number) => px >= 8 && py >= (format === 'phone' ? H * 0.14 : 8) && px + w <= W - 8 && py + h <= H - 8 &&
      !taken.some((r) => px < r.x + r.w + 8 && px + w + 8 > r.x && py < r.y + r.h + 8 && py + h + 8 > r.y)
    let found = { x, y }
    search: for (let d = 0; d < W / 2; d += 20)
      for (let a = 0; a < 16; a++) {
        const px = x + d * Math.cos((a * Math.PI) / 8)
        const py = y + d * Math.sin((a * Math.PI) / 8)
        if (clear(px, py)) { found = { x: px, y: py }; break search }
      }
    taken.push({ ...found, w, h })
    return found
  }

  const spots = [[0.02, 0.2], [0.74, 0.17], [0.05, 0.76], [0.72, 0.72], [0.4, 0.87], [0.38, 0.11]]
  const colours = [accent, paper, ink]
  const size = Math.min(W, H) * 0.026
  const labels = ['GLOW UP', 'THAT GIRL ERA', 'IT’S MY YEAR', 'SOFT LIFE', 'MANIFESTING', 'DREAM BIG']
  labels.slice(0, Math.min(6, Math.floor(photos.length / 5))).forEach((value, i) => {
    const fill = colours[i % 3]
    const width = Math.min(W * 0.34, size * 0.7 * value.length + size * 1.6)
    const label = text({
      x: 0, y: 0, w: width, text: value, size, rotation: [-4, 3, -3, 4, -2, 3][i], font: theme.heading, bold: true,
      color: fill === ink ? paper : isDark(fill) ? '#ffffff' : '#241a1d', paper: fill, shadow: true, part: 'deco',
    })
    Object.assign(label, place(Math.min(W - width - 10, spots[i][0] * W), spots[i][1] * H, width, label.h))
    items.push(label)
  })

  const decor = stickers ?? theme.decor
  const s = Math.min(W, H) * 0.07
  if (decor.length) {
    for (const [i, [x, y]] of [[0.17, 0.3], [0.82, 0.46], [0.2, 0.6], [0.66, 0.82]].slice(0, Math.min(4, Math.floor(photos.length / 7))).entries()) {
      const at = place(x * W, y * H, s, s)
      items.push({ ...sticker(decor[i % decor.length], at.x, at.y, s, i % 2 ? 10 : -10), part: 'deco' })
    }
    // two that decorate the corners of the title card
    items.push({ ...sticker(decor[0], card.x + card.w - s * 0.6, card.y - s * 0.4, s, 12), part: 'deco' })
    items.push({ ...sticker(decor[1 % decor.length], card.x - s * 0.4, card.y - s * 0.35, s, -16), part: 'deco' })
  }
  return { items, background: bg, pattern: 'plain', style: 'collage' }
}

/** Words the person added themselves, which a new arrangement should keep. */
export function extras(page: Page) {
  // boards saved before elements were marked cannot be told apart, so nothing is carried over
  if (!page.style) return []
  return page.items.filter((i) => i.type !== 'photo' && !i.part && !(i.type === 'text' && (i.box || i.tape)))
}
