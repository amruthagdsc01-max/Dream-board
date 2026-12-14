import type Konva from 'konva'
import { useMemo } from 'react'
import { Circle, Group, Image, Layer, Line, Rect, Text } from 'react-konva'
import { textHeight } from '../lib/items'
import { keyOf, type ImageMap } from '../lib/images'
import type { Format } from '../model/presets'
import type { Item, Page, PhotoItem, TextItem } from '../model/types'

export function Backdrop({ format, page }: { format: Format; page: Page }) {
  const pattern = useMemo(() => {
    const out = []
    const step = 36
    const ink = { stroke: '#a8778a', strokeWidth: 1, opacity: 0.16, perfectDrawEnabled: false }
    if (page.pattern === 'dots')
      for (let y = 18; y < format.h; y += step)
        for (let x = 18; x < format.w; x += step) out.push(<Circle key={`${x}-${y}`} x={x} y={y} radius={1.8} fill="#a8778a" opacity={0.22} perfectDrawEnabled={false} />)
    if (page.pattern === 'grid') for (let x = step; x < format.w; x += step) out.push(<Line key={`x${x}`} points={[x, 0, x, format.h]} {...ink} />)
    if (page.pattern === 'grid' || page.pattern === 'lines') for (let y = step; y < format.h; y += step) out.push(<Line key={`y${y}`} points={[0, y, format.w, y]} {...ink} />)
    return out
  }, [format, page.pattern])
  return (
    <Layer listening={false}>
      <Rect width={format.w} height={format.h} fill={page.background} />
      {pattern}
    </Layer>
  )
}

const shadow = (on: boolean) => (on ? { shadowColor: '#4a2533', shadowBlur: 14, shadowOpacity: 0.24, shadowOffsetY: 5 } : {})

export function crop(img: { width: number; height: number }, w: number, h: number, p: Pick<PhotoItem, 'zoom' | 'fx' | 'fy'>) {
  const r = w / h
  const width = Math.min(img.width, img.height * r) / p.zoom
  const height = Math.min(img.height, img.width / r) / p.zoom
  return { x: (img.width - width) * p.fx, y: (img.height - height) * p.fy, width, height }
}

function Photo({ item, images }: { item: PhotoItem; images: ImageMap }) {
  const img = images.get(item.assetId)
  const { w, h, frame, border } = item
  const framed = frame === 'polaroid' || frame === 'tape'
  const pad = framed ? Math.max(3, w * 0.035) : 0
  const foot = frame === 'polaroid' ? (item.caption ? Math.max(pad * 4, h * 0.13) : pad * 3) : pad
  const iw = Math.max(1, w - pad * 2)
  const ih = Math.max(1, h - pad - (framed ? foot : 0))
  const radius = frame === 'rounded' ? Math.min(w, h) * 0.08 : frame === 'circle' ? Math.min(w, h) / 2 : frame === 'flush' ? 0 : 2
  const edge = border ? { stroke: item.borderColor, strokeWidth: border } : {}
  return (
    <>
      <Rect width={w} height={h} fill="#fffdfc" cornerRadius={radius} {...shadow(item.shadow)} {...(framed ? edge : {})} />
      {img ? (
        <Image image={img} x={pad} y={pad} width={iw} height={ih} crop={crop(img, iw, ih, item)} cornerRadius={radius} {...(framed ? {} : edge)} />
      ) : (
        <Group listening={false}>
          <Rect x={pad} y={pad} width={iw} height={ih} fill="#f6e3ea" cornerRadius={radius} stroke="#c77d9b" strokeWidth={2} dash={[8, 6]} />
          <Text x={pad} y={pad} width={iw} height={ih} align="center" verticalAlign="middle" text={'＋\nadd photo'} fontFamily="Quicksand" fontStyle="700" fontSize={Math.min(34, iw * 0.13)} fill="#a35574" />
        </Group>
      )}
      {!!item.caption && (
        <Text text={item.caption} x={pad} y={h - Math.max(foot, 26)} width={iw} height={Math.max(foot, 26)} align="center" verticalAlign="middle" fontFamily="Caveat" fontStyle="700" fontSize={Math.max(12, Math.min(34, foot * 0.62))} fill="#5c2f3f" />
      )}
      {frame === 'tape' && <Rect x={w * 0.3} y={-h * 0.03} width={w * 0.4} height={Math.max(10, h * 0.07)} fill="#f4b6c8" opacity={0.78} rotation={-3} />}
    </>
  )
}

function Words({ item }: { item: TextItem }) {
  const pad = item.paper ? item.size * 0.4 : 0
  const h = textHeight(item)
  const blank = !item.text.trim()
  return (
    <>
      {item.paper
        ? <Rect width={item.w} height={blank ? item.h : h} fill={item.paper} cornerRadius={item.box ? 0 : 6} {...shadow(item.shadow)} />
        : <Rect width={item.w} height={h} />}
      {item.tape && <Rect x={item.w * 0.38} y={-item.size * 0.25} width={item.w * 0.24} height={item.size * 0.5} fill="#f2a7bd" opacity={0.6} rotation={-3} />}
      <Text text={item.text} x={pad} y={item.box ? 0 : pad} {...(item.box ? { height: h, verticalAlign: 'middle' } : {})} width={Math.max(1, item.w - pad * 2)} align={item.align} fontFamily={item.font}
        fontStyle={`${item.italic ? 'italic ' : ''}${item.bold ? '700' : '500'}`} fontSize={item.size} lineHeight={item.lineHeight} letterSpacing={item.spacing} fill={item.color} />
    </>
  )
}

export const heightOf = (i: Item) => (i.type === 'text' && i.text.trim() ? textHeight(i) : i.h)

interface NodeProps {
  item: Item
  images: ImageMap
  handlers?: Konva.NodeConfig
}

/** One element, positioned by its centre so rotation feels natural. */
export function ItemNode({ item, images, handlers }: NodeProps) {
  const h = heightOf(item)
  const img = images.get(keyOf(item))
  return (
    <Group id={item.id} name="item" x={item.x + item.w / 2} y={item.y + h / 2} offsetX={item.w / 2} offsetY={h / 2} rotation={item.rotation} opacity={item.opacity} {...handlers}>
      {item.type === 'photo' && <Photo item={item} images={images} />}
      {item.type === 'text' && <Words item={item} />}
      {item.type === 'sticker' && (
        img ? <Image image={img} width={item.w} height={item.h} {...shadow(item.shadow)} /> : <Rect width={item.w} height={item.h} />
      )}
    </Group>
  )
}
