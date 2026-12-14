import { create } from 'zustand'
import { adapt } from '../lib/arrange'
import { loadProject, saveProject } from '../lib/storage'
import { FORMATS } from '../model/presets'
import type { FormatId, Item, Page, Project } from '../model/types'

interface History { past: Page[]; future: Page[] }
interface State {
  project: Project | null
  selected: string | null
  history: Partial<Record<FormatId, History>>
  status: 'saved' | 'saving' | 'error'
  open: (id: string) => Promise<boolean>
  close: () => Promise<void>
  select: (id: string | null) => void
  /** change the current page; edits sharing a tag within a second are one undo step */
  edit: (fn: (page: Page) => Page, tag?: string) => void
  patch: (id: string, change: Partial<Item>, tag?: string) => void
  meta: (change: Partial<Project>) => void
  setFormat: (f: FormatId) => void
  undo: () => void
  redo: () => void
  save: () => Promise<void>
}

/** Set by the canvas so saving can capture a small preview for the home page. */
export const snapshot: { take?: () => string } = {}
let last = { tag: '', at: 0 }
let timer: ReturnType<typeof setTimeout> | undefined

export const pageOf = (p: Project) => p.pages[p.format]!

export const useEditor = create<State>((set, get) => {
  const dirty = (project: Project) => {
    set({ project: { ...project, updatedAt: Date.now() }, status: 'saving' })
    clearTimeout(timer)
    timer = setTimeout(() => void get().save(), 700)
  }
  const travel = (from: 'past' | 'future') => {
    const { project, history } = get()
    if (!project) return
    const h = history[project.format]
    if (!h?.[from].length) return
    last.tag = ''
    const page = from === 'past' ? h.past.at(-1)! : h.future[0]
    const next: History = from === 'past'
      ? { past: h.past.slice(0, -1), future: [pageOf(project), ...h.future] }
      : { past: [...h.past, pageOf(project)], future: h.future.slice(1) }
    set({ history: { ...history, [project.format]: next } })
    dirty({ ...project, pages: { ...project.pages, [project.format]: page } })
  }

  return {
    project: null, selected: null, history: {}, status: 'saved',

    async open(id) {
      const project = await loadProject(id)
      set({ project: project ?? null, selected: null, history: {}, status: 'saved' })
      return !!project
    },
    async close() {
      if (timer) await get().save()
      set({ project: null, selected: null, history: {} })
    },
    select: (selected) => set({ selected }),

    edit(fn, tag = '') {
      const { project, history } = get()
      if (!project) return
      const before = pageOf(project)
      const after = fn(before)
      const now = Date.now()
      const merge = !!tag && last.tag === tag && now - last.at < 1000
      last = { tag, at: now }
      const h = history[project.format] ?? { past: [], future: [] }
      set({ history: { ...history, [project.format]: { past: merge ? h.past : [...h.past.slice(-80), before], future: [] } } })
      dirty({ ...project, pages: { ...project.pages, [project.format]: after } })
    },
    patch(id, change, tag) {
      get().edit((page) => ({ ...page, items: page.items.map((i) => (i.id === id ? ({ ...i, ...change } as Item) : i)) }), tag && `${id}:${tag}`)
    },
    meta(change) {
      const { project } = get()
      if (project) dirty({ ...project, ...change })
    },
    setFormat(format) {
      const { project } = get()
      if (!project || project.format === format) return
      const pages = { ...project.pages }
      // a new size starts as an adapted copy; the original stays untouched
      pages[format] ??= adapt(pageOf(project), project.format, format)
      set({ selected: null })
      dirty({ ...project, format, pages })
    },
    undo: () => travel('past'),
    redo: () => travel('future'),

    async save() {
      clearTimeout(timer)
      timer = undefined
      const { project } = get()
      if (!project) return
      let thumb = project.thumb
      try { thumb = snapshot.take?.() || thumb } catch { /* preview is optional */ }
      try {
        const saved = { ...project, thumb }
        await saveProject(saved)
        if (get().project === project) set({ project: saved, status: 'saved' })
      } catch {
        set({ status: 'error' })
      }
    },
  }
})

export const currentFormat = (p: Project) => FORMATS[p.format]
