import { createStore, del, entries, get, set } from 'idb-keyval'
import type { AssetMeta, Project } from '../model/types'
import { uid } from './items'

/** Everything stays in this browser. Photos never leave the device. */
const projects = createStore('dreamboard-projects', 'projects')
const assets = createStore('dreamboard-assets', 'assets')

export interface AssetBlobs { original: Blob; preview: Blob; thumb: Blob }

export const listProjects = async () =>
  ((await entries(projects)).map((e) => e[1]) as Project[]).sort((a, b) => b.updatedAt - a.updatedAt)
export const loadProject = (id: string) => get<Project>(id, projects)
export const saveProject = (p: Project) => set(p.id, p, projects)
export const loadAsset = (id: string) => get<AssetBlobs>(id, assets)
export const saveAsset = (id: string, a: AssetBlobs) => set(id, a, assets)

/** Remove stored pictures that no board refers to any more. */
export async function deleteProject(id: string) {
  const gone = await loadProject(id)
  await del(id, projects)
  const kept = new Set((await listProjects()).flatMap((p) => p.assets.map((a) => a.id)))
  await Promise.all((gone?.assets ?? []).filter((a) => !kept.has(a.id)).map((a) => del(a.id, assets)))
}

export async function duplicateProject(id: string) {
  const p = await loadProject(id)
  if (!p) return
  const now = Date.now()
  await saveProject({ ...structuredClone(p), id: uid(), name: `${p.name} (copy)`, createdAt: now, updatedAt: now })
}

/* ---------- picture processing ---------- */
async function shrink(bitmap: ImageBitmap, max: number): Promise<Blob> {
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(bitmap.width * k))
  c.height = Math.max(1, Math.round(bitmap.height * k))
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, c.width, c.height)
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('Could not process picture'))), 'image/webp', 0.9))
}

export async function importPictures(files: File[], category: string, onProgress: (done: number, total: number) => void) {
  const added: AssetMeta[] = []
  const failed: string[] = []
  for (const [i, file] of files.entries()) {
    try {
      const bitmap = await createImageBitmap(file)
      const id = uid()
      await saveAsset(id, { original: file, preview: await shrink(bitmap, 1400), thumb: await shrink(bitmap, 260) })
      added.push({ id, name: file.name, w: bitmap.width, h: bitmap.height, category })
      bitmap.close()
    } catch (e) {
      failed.push(e instanceof DOMException && e.name === 'QuotaExceededError' ? `${file.name} (browser storage is full)` : file.name)
    }
    onProgress(i + 1, files.length)
  }
  // ask the browser not to clear saved boards when space runs low
  void navigator.storage?.persist?.()
  return { added, failed }
}

/* ---------- backup file: move a board to another device ---------- */
const toDataUrl = (b: Blob) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(b) })

export async function backup(p: Project) {
  const pictures: Record<string, string> = {}
  for (const a of p.assets) {
    const blobs = await loadAsset(a.id)
    if (blobs) pictures[a.id] = await toDataUrl(blobs.original)
  }
  return new Blob([JSON.stringify({ app: 'dreamboard', version: 1, project: p, pictures })], { type: 'application/json' })
}

export async function restore(file: File) {
  const data = JSON.parse(await file.text())
  if (data?.app !== 'dreamboard' || !data.project?.pages) throw new Error('That is not a Dreamboard backup file.')
  const p = data.project as Project
  for (const a of p.assets) {
    const url = data.pictures[a.id] as string | undefined
    if (!url?.startsWith('data:image/')) continue
    const original = await (await fetch(url)).blob()
    const bitmap = await createImageBitmap(original)
    await saveAsset(a.id, { original, preview: await shrink(bitmap, 1400), thumb: await shrink(bitmap, 260) })
    bitmap.close()
  }
  await saveProject({ ...p, id: uid(), updatedAt: Date.now(), thumb: p.thumb?.startsWith('data:image/') ? p.thumb : '' })
}
