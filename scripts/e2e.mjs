// End-to-end check. Needs `npm run dev`. Makes its own test pictures; no personal photos.
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium, devices } from 'playwright-core'

const URL_ = process.env.APP_URL ?? 'http://localhost:5174'
mkdirSync('exports/pictures', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? 'msedge' })
let failed = 0
const check = (ok, what) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`) }
const errors = []
const watch = (page) => {
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'Renamed board' : undefined))
}

/* test pictures in mixed shapes, plus one very large one */
async function pictures(page) {
  const specs = [...Array.from({ length: 34 }, (_, i) => [[900, 1200], [1200, 900], [900, 900], [800, 1400]][i % 4]), [7000, 5000]]
  const files = []
  for (const [i, [w, h]] of specs.entries()) {
    const url = await page.evaluate(([w, h, i]) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const x = c.getContext('2d')
      const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, `hsl(${i * 37},60%,75%)`); g.addColorStop(1, `hsl(${i * 37 + 60},50%,45%)`)
      x.fillStyle = g; x.fillRect(0, 0, w, h)
      x.fillStyle = '#fff'; x.font = `bold ${Math.min(w, h) / 3}px sans-serif`; x.textAlign = 'center'; x.fillText(i + 1, w / 2, h / 2)
      return c.toDataURL('image/jpeg', 0.85)
    }, [w, h, i])
    files.push({ name: `photo-${i + 1}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1], 'base64') })
  }
  return files
}

const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, acceptDownloads: true })
const page = await context.newPage()
watch(page)
await page.goto(URL_)
await page.getByRole('heading', { name: /Your Dreams Deserve/ }).waitFor()
await page.screenshot({ path: 'exports/home.png', fullPage: true })
const files = await pictures(page)

const stageItems = () => page.evaluate(() => {
  const stage = window.Konva.stages[0]
  const s = stage.scaleX()
  return stage.getLayers()[1].getChildren().map((g) => {
    const r = g.getClientRect()
    return { id: g.id(), x: r.x / s, y: r.y / s, w: r.width / s, h: r.height / s, rot: g.rotation(), opacity: g.opacity(), images: g.find('Image').length, rects: g.find('Rect').length, words: g.find('Text').map((t) => t.text()).join(' '), W: stage.width() / s, H: stage.height() / s }
  })
})
const photos = async () => (await stageItems()).filter((i) => i.rects && !i.words && i.images)
const count = async () => (await stageItems()).length
const get = async (id) => (await stageItems()).find((i) => i.id === id)
const saved = () => page.locator('[data-testid=save-status]').filter({ hasText: 'Saved' }).waitFor()
const centre = async (id) => {
  const box = await page.locator('[data-testid=canvas] canvas').first().boundingBox()
  const r = await page.evaluate((id) => window.Konva.stages[0].findOne('#' + id).getClientRect(), id)
  return { x: box.x + r.x + r.width / 2, y: box.y + r.y + r.height / 2 }
}

/* create flow with 35 pictures at once */
await page.getByRole('link', { name: 'Create My Vision Board' }).click()
await page.locator('#owner').fill('Test Maya')
await page.locator('#title').fill('Glow Year')
await page.getByRole('button', { name: 'Next' }).click()
await page.getByRole('button', { name: 'Lavender Dreams' }).click()
await page.getByRole('button', { name: /^Laptop/ }).click()
await page.getByRole('button', { name: 'Next' }).click()
let t0 = Date.now()
await page.locator('[data-testid=create-files]').setInputFiles(files)
await page.getByRole('button', { name: 'Create my board' }).click()
await page.locator('[data-testid=canvas]').waitFor({ timeout: 120000 })
await page.waitForFunction(() => window.Konva?.stages[0]?.find('Image').length >= 35, null, { timeout: 60000 })
check((await photos()).length === 35, `35 pictures (one 35-megapixel) arranged in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
let items = await stageItems()
const widths = (await photos()).map((p) => p.w)
check(Math.max(...widths) > Math.min(...widths) * 1.6, `sizes vary: ${Math.round(Math.min(...widths))} to ${Math.round(Math.max(...widths))}`)
check(items.every((i) => i.x + i.w / 2 > 0 && i.y + i.h / 2 > 0 && i.x + i.w / 2 < i.W && i.y + i.h / 2 < i.H), 'everything sits on the canvas')
check(items.some((i) => i.words.includes('TEST MAYA')), 'title card shows the name')
await saved()
const loaded = await page.waitForFunction(() => {
  const imgs = [...document.querySelectorAll('[data-testid=asset] img')].slice(0, 12)
  return imgs.length === 12 && imgs.every((i) => i.complete && i.naturalWidth > 0)
}, null, { timeout: 8000 }).then(() => true, () => false)
check(loaded, 'thumbnails show in the picture panel')
await page.screenshot({ path: 'exports/editor.png' })

/* upload more later */
await page.locator('[data-testid=file-input]').setInputFiles(files.slice(0, 2).map((f, i) => ({ ...f, name: `later-${i}.jpg` })))
await page.waitForFunction(() => document.querySelectorAll('[data-testid=asset]').length === 37)
await page.waitForTimeout(600)
check((await photos()).length === 37, 'more pictures can be added later')
await page.getByLabel('Search pictures').fill('later')
check((await page.locator('[data-testid=asset]').count()) === 2, 'search pictures')
await page.getByLabel('Search pictures').fill('')

/* drag, resize, rotate, layers */
const target = (await photos()).at(-1)
let p = await centre(target.id)
await page.mouse.click(p.x, p.y)
t0 = Date.now()
await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x - 150, p.y - 90, { steps: 20 }); await page.mouse.up()
check(Date.now() - t0 < 3000, `dragging stays responsive (${Date.now() - t0}ms for 20 moves)`)
const moved = await get(target.id)
check(moved.x < target.x - 60, 'drag moves a picture')
await page.getByRole('button', { name: 'Undo' }).click()
check(Math.abs((await get(target.id)).x - target.x) < 3, 'undo')
await page.getByRole('button', { name: 'Redo' }).click()
check(Math.abs((await get(target.id)).x - moved.x) < 3, 'redo')
const corner = await page.evaluate(() => { const r = window.Konva.stages[0].findOne('Transformer').findOne('.bottom-right').getClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
const box = await page.locator('[data-testid=canvas] canvas').first().boundingBox()
await page.mouse.move(box.x + corner.x, box.y + corner.y); await page.mouse.down(); await page.mouse.move(box.x + corner.x + 50, box.y + corner.y + 60, { steps: 6 }); await page.mouse.up()
check((await get(target.id)).w > moved.w + 10, 'corner handle resizes')
await page.getByLabel('Rotation').fill('25')
check(Math.abs((await get(target.id)).rot - 25) < 0.1, 'rotate')
await page.getByLabel('Crop zoom').fill('2')
await page.getByRole('button', { name: 'Circle' }).click()
await page.getByLabel('Caption').fill('dream trip')
await page.getByLabel('Opacity').fill('0.5')
const edited = await get(target.id)
check(edited.words === 'dream trip' && edited.opacity === 0.5, 'crop, frame, caption and transparency')
const order = async () => (await stageItems()).findIndex((i) => i.id === target.id)
await page.getByRole('button', { name: 'Send to back' }).click()
check((await order()) === 0, 'send to back')
await page.getByRole('button', { name: 'Bring to front' }).click()
check((await order()) === (await count()) - 1, 'bring to front')
await page.getByRole('button', { name: 'Lock', exact: true }).click()
check(await page.getByRole('button', { name: 'Delete', exact: true }).isDisabled(), 'locked elements cannot be deleted')
await page.getByRole('button', { name: 'Locked' }).click()
let n = await count()
await page.getByRole('button', { name: 'Duplicate', exact: true }).click()
check((await count()) === n + 1, 'duplicate')
await page.getByRole('button', { name: 'Delete', exact: true }).click()
check((await count()) === n, 'delete')

/* text, affirmations, stickers, categories, colours */
const tool = (name) => page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name }).click()
await tool('Text')
await page.getByRole('button', { name: 'Add a heading' }).click()
await page.getByLabel('Words').fill('Hello future')
await page.getByLabel('Font', { exact: true }).selectOption('Caveat')
await page.getByRole('button', { name: 'Italic' }).click()
await page.getByLabel('Letter spacing').fill('4')
let last = (await stageItems()).at(-1)
check(last.words === 'Hello future', 'add and edit text')
p = await centre(last.id)
await page.mouse.dblclick(p.x, p.y)
await page.getByLabel('Edit text on canvas').fill('Typed on canvas')
await page.getByRole('navigation', { name: 'Tools' }).click({ position: { x: 5, y: 600 } })
await page.waitForTimeout(200)
check((await get(last.id)).words === 'Typed on canvas', 'edit words directly on the canvas')
n = await count()
await tool('Affirm')
await page.getByLabel('Search affirmations').fill('abundance')
await page.getByRole('button', { name: 'I attract abundance and financial freedom.' }).click()
await page.getByLabel('Your own affirmation').fill('I finish what I start.')
await page.getByRole('button', { name: 'Add mine' }).click()
await tool('Stickers')
await page.getByLabel('Search stickers').fill('passport')
await page.getByRole('button', { name: 'Sticker: Passport' }).click()
await page.getByLabel('Search stickers').fill('')
await page.getByRole('button', { name: 'Emoji 🎀' }).click()
check((await count()) === n + 4, 'affirmations, sticker and emoji added')
await tool('Categories')
await page.getByLabel('New category').fill('Garden')
await page.getByRole('button', { name: 'Add category' }).click()
await page.getByLabel('Rename Garden').fill('My Garden')
await page.getByRole('button', { name: 'Delete My Garden' }).click()
check((await page.getByLabel('Rename My Garden').count()) === 0, 'create, rename and delete a category')
await tool('Colours')
await page.getByRole('button', { name: 'Luxury & Gold' }).click()
const fills = () => page.evaluate(() => window.Konva.stages[0].find('Rect').map((r) => r.fill()).join())
check((await fills()).includes('#14110D'), 'theme recolours the board')

/* canvas sizes are independent */
const laptop = JSON.stringify((await stageItems()).map((i) => [Math.round(i.x), Math.round(i.y)]))
await page.getByLabel('Canvas size').selectOption('phone')
await page.waitForTimeout(500)
items = await stageItems()
check(items[0].H === 1920 && (await photos()).length >= 36, 'phone size keeps every picture')
await page.getByRole('button', { name: 'Fit to screen' }).click()
await page.getByLabel('Canvas size').selectOption('laptop')
await page.waitForTimeout(500)
check(JSON.stringify((await stageItems()).map((i) => [Math.round(i.x), Math.round(i.y)])) === laptop, 'laptop design is untouched')

/* reload keeps work */
n = await count()
await saved()
await page.reload()
await page.locator('[data-testid=canvas]').waitFor()
await page.waitForFunction((n) => window.Konva?.stages[0]?.getLayers()[1].getChildren().length === n, n, { timeout: 20000 })
check((await stageItems()).some((i) => i.words === 'Typed on canvas'), 'work survives a browser refresh')

/* export */
const jobs = [['Phone', 'png', 1080, 1920], ['Laptop', 'jpeg', 3840, 2160], ['A4 Print', 'pdf'], ['A3 Print', 'pdf']]
await page.getByRole('button', { name: 'Export' }).click()
const dialog = page.getByRole('dialog')
await dialog.getByAltText('Preview of your board').waitFor({ timeout: 30000 })
for (const [size, kind, w, h] of jobs) {
  await dialog.getByRole('button', { name: size, exact: true }).click()
  await dialog.getByRole('button', { name: kind, exact: true }).click()
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), dialog.getByRole('button', { name: 'Download' }).click()])
  const file = `exports/${dl.suggestedFilename()}`
  await dl.saveAs(file)
  const buf = readFileSync(file)
  if (kind === 'png') check(buf.readUInt32BE(16) === w && buf.readUInt32BE(20) === h, `${size} PNG is ${w}×${h}`)
  else if (kind === 'jpeg') check(buf[0] === 0xff && buf.length > 100000, `${size} JPEG, ${(buf.length / 1e6).toFixed(1)} MB`)
  else check(buf.subarray(0, 4).toString() === '%PDF', `${size} PDF, ${(buf.length / 1e6).toFixed(1)} MB`)
}
await dialog.getByRole('button', { name: 'Close' }).click()

/* project management */
await page.getByRole('link', { name: 'Home' }).click()
await page.locator('[data-testid=board-card]').first().waitFor()
check(await page.locator('[data-testid=board-card] img').count() === 1, 'saved board has a preview')
await page.getByRole('button', { name: /^Duplicate/ }).click()
await page.waitForFunction(() => document.querySelectorAll('[data-testid=board-card]').length === 2)
check(true, 'duplicate board')
await page.getByRole('button', { name: /^Rename/ }).first().click()
await page.getByRole('heading', { name: 'Renamed board' }).waitFor()
check(true, 'rename board')
const [bk] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Back up/ }).first().click()])
await bk.saveAs('exports/backup.dreamboard')
await page.getByRole('button', { name: /^Delete/ }).first().click()
await page.waitForFunction(() => document.querySelectorAll('[data-testid=board-card]').length === 1)
check(true, 'delete board')
await page.locator('[data-testid=restore]').setInputFiles('exports/backup.dreamboard')
await page.getByText('Board restored.').waitFor({ timeout: 60000 })
check((await page.locator('[data-testid=board-card]').count()) === 2, 'backup restores a board')
await page.getByRole('link', { name: /Continue editing/ }).click()
await page.locator('[data-testid=canvas]').waitFor()
check(true, 'continue editing')

/* every template */
// collage style
const layout = () => page.evaluate(async () => {
  const req = indexedDB.open('dreamboard-projects')
  const db = await new Promise((r) => (req.onsuccess = () => r(req.result)))
  const all = await new Promise((r) => { const q = db.transaction(db.objectStoreNames[0]).objectStore(db.objectStoreNames[0]).getAll(); q.onsuccess = () => r(q.result) })
  const p = all.sort((a, b) => b.updatedAt - a.updatedAt)[0]
  const page = p.pages[p.format]
  const tiles = page.items.filter((i) => (i.type === 'photo' && i.frame === 'flush') || (i.type === 'text' && i.box))
  const size = { phone: [1080, 1920], laptop: [1920, 1080], a4: [1240, 1754], a3: [1754, 1240] }[p.format]
  return { style: page.style, format: p.format, photos: page.items.filter((i) => i.type === 'photo').length, covered: tiles.reduce((s, i) => s + i.w * i.h, 0) / (size[0] * size[1]), outside: tiles.filter((i) => i.x < -1 || i.y < -1 || i.x + i.w > size[0] + 1 || i.y + i.h > size[1] + 1).length }
})
await page.goto(URL_ + '/#/new')
await page.getByLabel('Board title').fill('Collage Year')
await page.getByRole('button', { name: 'Next' }).click()
await page.getByRole('button', { name: /^Collage/ }).click()
await page.getByRole('button', { name: /^Laptop/ }).click()
await page.getByRole('button', { name: 'Next' }).click()
await page.getByTestId('create-files').setInputFiles(files.slice(0, 27))
await page.getByRole('button', { name: 'Create my board' }).click()
await page.getByText('Saved', { exact: true }).waitFor({ timeout: 60000 })
await page.waitForTimeout(2500)
let c = await layout()
check(c.style === 'collage' && c.photos === 27 && c.covered > 0.995 && !c.outside, `collage fills the laptop edge to edge with 27 pictures (${(c.covered * 100).toFixed(1)}%)`)
await page.screenshot({ path: 'exports/collage.png' })
await page.locator('select').filter({ hasText: 'Phone' }).first().selectOption('phone')
await page.waitForTimeout(2500)
c = await layout()
check(c.format === 'phone' && c.photos === 27 && c.covered > 0.995 && !c.outside, 'collage re-tiles for a phone')
await page.screenshot({ path: 'exports/collage-phone.png' })
await page.getByRole('button', { name: 'scrapbook', exact: true }).click()
await page.waitForTimeout(1500)
c = await layout()
check(c.style === 'scrapbook' && c.photos === 27, 'switches to scrapbook with every picture')
await page.getByRole('button', { name: 'collage', exact: true }).click()
await page.waitForTimeout(1500)
c = await layout()
check(c.style === 'collage' && c.photos === 27 && c.covered > 0.995, 'and back to collage')

await page.goto(URL_ + '/#/new/travel')
await page.getByRole('button', { name: 'Next' }).click()
await page.getByRole('button', { name: 'Next' }).click()
await page.getByRole('button', { name: 'Skip pictures for now' }).click()
await page.waitForFunction(() => window.Konva?.stages[0]?.find('Text').some((t) => t.text().includes('add photo')))
const empty = () => page.evaluate(() => window.Konva.stages[0].find('Text').filter((t) => t.text().includes('add photo')).length)
check((await empty()) === 16, 'travel template has 16 editable photo spaces')
await page.locator('[data-testid=file-input]').setInputFiles(files.slice(0, 4))
await page.waitForTimeout(2500)
check((await empty()) === 12, 'uploads fill the empty spaces')

/* mobile: a fresh phone */
const phone = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined })
const m = await phone.newPage()
watch(m)
await m.goto(URL_)
await m.getByRole('link', { name: 'Create My Vision Board' }).tap()
await m.getByRole('button', { name: 'Next' }).tap()
await m.getByRole('button', { name: 'Next' }).tap()
await m.locator('[data-testid=create-files]').setInputFiles(files.slice(0, 8))
await m.getByRole('button', { name: 'Create my board' }).tap()
await m.waitForFunction(() => window.Konva?.stages[0]?.find('Image').length >= 8, null, { timeout: 60000 })
check(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone layout has no sideways scroll')
await m.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Stickers' }).tap()
await m.getByRole('button', { name: 'Sticker: Heart' }).tap()
await m.getByRole('button', { name: 'Close panel' }).tap()
await m.waitForTimeout(500)
await m.screenshot({ path: 'exports/mobile-editor.png' })
const out = await m.getByRole('button', { name: 'Export' }).boundingBox()
check(out.x + out.width <= (await m.evaluate(() => innerWidth)), 'Export button fits on a phone screen')
/* drag with a real touch */
const read = () => m.evaluate(() => { const g = window.Konva.stages[0].getLayers()[1].getChildren().at(-1); return { x: g.x(), y: g.y(), c: g.getClientRect() } })
const a = await read()
const mb = await m.locator('[data-testid=canvas] canvas').first().boundingBox()
const cdp = await phone.newCDPSession(m)
const at = (dx) => [{ x: mb.x + a.c.x + a.c.width / 2 + dx, y: mb.y + a.c.y + a.c.height / 2 + dx }]
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i * 6) })
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
await m.waitForTimeout(300)
check((await read()).x > a.x + 20, 'touch drag works on a phone')
await m.getByRole('button', { name: 'Edit', exact: true }).tap()
check(await m.getByRole('complementary', { name: 'Edit element' }).isVisible(), 'phone editing sheet opens')
await m.goto(URL_)
await m.screenshot({ path: 'exports/mobile-home.png' })

check(errors.length === 0, `no console errors ${errors.slice(0, 4).join(' | ')}`)
await browser.close()
console.log(failed ? `${failed} FAILED` : 'ALL PASSED')
process.exit(failed ? 1 : 0)
