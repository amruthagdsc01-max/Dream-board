import { useEffect, useState } from 'react'
import { stickerById } from '../model/stickers'
import type { Item } from '../model/types'
import { loadAsset } from './storage'

export type ImageMap = Map<string, HTMLImageElement>
const cache = new Map<string, Promise<HTMLImageElement | null>>()
const urls = new Map<string, Promise<string>>()

export const decode = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = () => ok(null)
    img.src = src
  })

/** Object URL of a stored picture, made once. */
export function assetUrl(id: string, size: 'preview' | 'thumb') {
  const key = `${size}:${id}`
  if (!urls.has(key)) urls.set(key, loadAsset(id).then((a) => (a ? URL.createObjectURL(a[size]) : '')))
  return urls.get(key)!
}

export const keyOf = (i: Item) => (i.type === 'photo' ? i.assetId : i.type === 'sticker' ? `s:${i.kind}` : '')

export function loadImage(key: string) {
  if (!cache.has(key))
    cache.set(key, key.startsWith('s:') ? decode(stickerById.get(key.slice(2))?.src ?? '') : assetUrl(key, 'preview').then(decode))
  return cache.get(key)!
}

export async function loadImages(items: Item[]): Promise<ImageMap> {
  const keys = [...new Set(items.map(keyOf).filter(Boolean))]
  const loaded = await Promise.all(keys.map(async (k) => [k, await loadImage(k)] as const))
  return new Map(loaded.filter((e): e is [string, HTMLImageElement] => !!e[1]))
}

/** Only pictures that are on the canvas are decoded. */
export function useImages(items: Item[]) {
  const [images, setImages] = useState<ImageMap>(new Map())
  const signature = [...new Set(items.map(keyOf).filter(Boolean))].sort().join()
  useEffect(() => {
    let live = true
    void loadImages(items).then((m) => { if (live) setImages(m) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])
  return images
}
