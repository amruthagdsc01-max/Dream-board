export type FormatId = 'phone' | 'laptop' | 'a4' | 'a3'
export type FrameStyle = 'polaroid' | 'rounded' | 'plain' | 'tape' | 'circle' | 'flush'

interface Base {
  id: string
  x: number
  y: number
  w: number
  h: number
  rotation: number
  opacity: number
  locked: boolean
  shadow: boolean
  /** set on generated elements so a new arrangement can replace them */
  part?: 'title' | 'deco'
}
export interface PhotoItem extends Base {
  type: 'photo'
  /** '' is an empty placeholder waiting for a picture */
  assetId: string
  frame: FrameStyle
  border: number
  borderColor: string
  /** non-destructive crop: zoom ≥ 1, focus point 0..1 */
  zoom: number
  fx: number
  fy: number
  caption: string
}
export interface TextItem extends Base {
  type: 'text'
  text: string
  font: string
  size: number
  color: string
  align: 'left' | 'center' | 'right'
  bold: boolean
  italic: boolean
  spacing: number
  lineHeight: number
  /** paper colour behind the words, '' for none */
  paper: string
  tape: boolean
  /** fixed tile height with the words centred, used by collages */
  box?: number
}
export interface StickerItem extends Base {
  type: 'sticker'
  /** key in the sticker library */
  kind: string
}
export type Item = PhotoItem | TextItem | StickerItem

export interface Page {
  items: Item[]
  background: string
  pattern: 'plain' | 'dots' | 'grid' | 'lines'
  style?: LayoutStyle
}
export type LayoutStyle = 'scrapbook' | 'collage'

export interface Palette { bg: string; paper: string; card: string; accent: string; ink: string }
export interface AssetMeta { id: string; name: string; w: number; h: number; category: string }
export interface Category { id: string; name: string }

export interface BoardInfo { owner: string; title: string; year: string; subtitle: string; themeId: string; palette: Palette }

export interface Project extends BoardInfo {
  id: string
  name: string
  format: FormatId
  /** one independent design per canvas size */
  pages: Partial<Record<FormatId, Page>>
  assets: AssetMeta[]
  categories: Category[]
  createdAt: number
  updatedAt: number
  thumb: string
}
