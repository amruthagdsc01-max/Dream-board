/** All stickers are original SVG drawings or text labels, so they are safe to ship and export. */
export interface Sticker { id: string; name: string; group: string; src: string; ratio: number }

const svg = (body: string, w = 100, h = 100) =>
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 6}" height="${h * 6}">${body}</svg>`)
const O = 'stroke="#fff" stroke-width="4" stroke-linejoin="round" paint-order="stroke"'
const L = 'stroke="#7a3b50" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"'
const heart = 'M50 88 C10 60 4 38 16 24 C28 10 45 16 50 30 C55 16 72 10 84 24 C96 38 90 60 50 88 Z'

const art: [string, string, string, string, number?, number?][] = [
  ['bow', 'Pink bow', 'Coquette', `<g fill="#f29bb3" ${O}><path d="M50 46 C30 18 6 20 9 40 C11 60 32 60 50 50Z"/><path d="M50 46 C70 18 94 20 91 40 C89 60 68 60 50 50Z"/><path d="M45 52 L28 88 L40 82 L46 92 L52 54Z"/><path d="M55 52 L72 88 L60 82 L54 92 L48 54Z"/><rect x="41" y="39" width="18" height="18" rx="6" fill="#e77d9b"/></g>`],
  ['ribbon', 'Ribbon', 'Coquette', `<path d="M4 58 C24 20 40 84 58 46 C70 22 86 30 96 22 L92 40 L98 50 C80 46 74 70 58 70 C40 70 28 48 10 74Z" fill="#f4aec4" ${O}/>`],
  ['heart', 'Heart', 'Coquette', `<path d="${heart}" fill="#ee8fa9" ${O}/>`],
  ['lace', 'Lace doily', 'Coquette', `<g fill="#fff" stroke="#e9b5c9" stroke-width="2">${Array.from({ length: 16 }, (_, i) => `<circle cx="${50 + 38 * Math.cos((i * Math.PI) / 8)}" cy="${50 + 38 * Math.sin((i * Math.PI) / 8)}" r="9"/>`).join('')}<circle cx="50" cy="50" r="36"/><circle cx="50" cy="50" r="24" stroke-dasharray="3 5"/></g>`],
  ['envelope', 'Love letter', 'Coquette', `<rect x="8" y="24" width="84" height="56" rx="6" fill="#fff4f6" stroke="#d9728f" stroke-width="4"/><path d="M10 28 L50 58 L90 28" fill="none" stroke="#d9728f" stroke-width="4"/><path transform="translate(33 40) scale(.34)" d="${heart}" fill="#e77d9b"/>`],
  ['airplane', 'Airplane', 'Travel', `<path d="M94 8 L6 42 L36 54 L44 90 L58 66 L78 78 Z" fill="#fff" stroke="#d9728f" stroke-width="4" stroke-linejoin="round"/><path d="M36 54 L94 8 L44 90" fill="#f8c7d5" stroke="#d9728f" stroke-width="3"/>`],
  ['passport', 'Passport', 'Travel', `<rect x="20" y="8" width="60" height="84" rx="7" fill="#7d3b52" ${O}/><circle cx="50" cy="44" r="17" fill="none" stroke="#f3d38a" stroke-width="3"/><path d="M33 44h34 M50 27c-12 10-12 24 0 34 M50 27c12 10 12 24 0 34 M34 74h32" fill="none" stroke="#f3d38a" stroke-width="3"/>`],
  ['suitcase', 'Suitcase', 'Travel', `<path d="M38 26V14h24v12" fill="none" ${L}/><rect x="12" y="26" width="76" height="62" rx="10" fill="#f4b9a0" ${L}/><path d="M32 26v62 M68 26v62" fill="none" ${L}/><circle cx="50" cy="56" r="10" fill="#fff" ${L}/>`],
  ['map', 'Map', 'Travel', `<path d="M8 22 L36 10 L64 22 L92 10 V78 L64 90 L36 78 L8 90Z" fill="#cfe4c6" ${L}/><path d="M36 10v68 M64 22v68" fill="none" ${L}/><path d="M50 34c-12 0-14 14 0 30 14-16 12-30 0-30z" fill="#e8647c" stroke="#fff" stroke-width="3"/>`],
  ['postcard', 'Postcard', 'Travel', `<rect x="4" y="20" width="92" height="62" rx="4" fill="#fff9ee" ${L}/><path d="M54 28v46 M62 50h26 M62 60h26 M62 70h18" fill="none" ${L}/><rect x="74" y="28" width="15" height="17" fill="#a9d3ee" ${L}/><path d="M10 68l12-18 9 12 7-8 10 14z" fill="#f4aec4"/>`],
  ['books', 'Books', 'Study', `<g ${O}><rect x="12" y="66" width="76" height="20" rx="4" fill="#d9728f"/><rect x="18" y="46" width="70" height="20" rx="4" fill="#f7c4d2"/><rect x="10" y="26" width="72" height="20" rx="4" fill="#b98a9d"/></g><path d="M20 76h56 M28 56h48 M18 36h52" stroke="#fff" stroke-width="3"/>`],
  ['notebook', 'Notebook', 'Study', `<rect x="22" y="8" width="62" height="84" rx="6" fill="#bcd8ff" ${L}/><path d="M34 8v84" ${L}/><path d="M16 22h14 M16 40h14 M16 58h14 M16 76h14 M46 32h26 M46 44h26" fill="none" ${L}/>`],
  ['pen', 'Pen', 'Study', `<path d="M70 8l22 22-54 54-28 8 8-28z" fill="#ffd98a" ${L}/><path d="M18 64l18 18 M62 16l22 22" fill="none" ${L}/><path d="M10 92l8-8" ${L}/>`],
  ['gradcap', 'Graduation cap', 'Study', `<path d="M50 14 L96 36 L50 58 L4 36Z" fill="#3f3550" ${O}/><path d="M24 48v22c14 14 38 14 52 0V48L50 60Z" fill="#594b70" ${O}/><path d="M84 42v30" stroke="#f3c65a" stroke-width="4"/><circle cx="84" cy="76" r="6" fill="#f3c65a"/>`],
  ['star', 'Star', 'Aesthetic', `<path d="M50 6 L62 36 L94 39 L69 60 L77 92 L50 74 L23 92 L31 60 L6 39 L38 36 Z" fill="#ffd98a" ${O}/>`],
  ['sparkle', 'Sparkle', 'Aesthetic', `<path d="M50 4 C54 34 66 46 96 50 C66 54 54 66 50 96 C46 66 34 54 4 50 C34 46 46 34 50 4 Z" fill="#f2a7bd" ${O}/>`],
  ['cloud', 'Cloud', 'Aesthetic', `<path d="M24 76 C4 76 4 48 24 48 C24 24 56 18 64 40 C84 30 98 54 84 64 C90 76 76 78 70 76 Z" fill="#fff" stroke="#f3b8c8" stroke-width="3"/>`],
  ['flower', 'Flower', 'Aesthetic', `<g fill="#f7b2c6" ${O}><path d="M50 8 C68 8 70 30 62 40 C76 28 96 44 86 60 C78 72 66 64 60 60 C72 74 64 94 50 92 C36 94 28 74 40 60 C34 64 22 72 14 60 C4 44 24 28 38 40 C30 30 32 8 50 8Z"/></g><circle cx="50" cy="50" r="11" fill="#ffe08f"/>`],
  ['butterfly', 'Butterfly', 'Aesthetic', `<g fill="#f4aec4" ${O}><path d="M48 48 C30 8 2 16 8 38 C12 56 34 55 48 52Z"/><path d="M52 48 C70 8 98 16 92 38 C88 56 66 55 52 52Z"/><path d="M48 54 C24 54 16 74 28 84 C40 92 48 70 48 58Z"/><path d="M52 54 C76 54 84 74 72 84 C60 92 52 70 52 58Z"/></g><path d="M50 34 V78 M50 36 L42 22 M50 36 L58 22" stroke="#8a4a5c" stroke-width="4" fill="none" stroke-linecap="round"/>`],
  ['nazar', 'Nazar / evil eye', 'Aesthetic', `<circle cx="50" cy="50" r="44" fill="#2d55a5" ${O}/><circle cx="50" cy="50" r="31" fill="#fff"/><circle cx="50" cy="50" r="20" fill="#7fc4ea"/><circle cx="50" cy="50" r="10" fill="#1d2440"/>`],
  ['tape-pink', 'Pink washi', 'Tapes & frames', `<g opacity=".8"><path d="M3 4L157 2l-3 9 4 9-4 9 3 9L5 40l3-9-5-9 5-9z" fill="#f4aec4"/><path d="M20 0v40 M50 0v40 M80 0v40 M110 0v40 M140 0v40" stroke="#fff" stroke-width="6" opacity=".5"/></g>`, 160, 42],
  ['tape-beige', 'Kraft washi', 'Tapes & frames', `<path d="M3 4L157 2l-3 9 4 9-4 9 3 9L5 40l3-9-5-9 5-9z" fill="#d8bd95" opacity=".82"/>`, 160, 42],
  ['tape-check', 'Check washi', 'Tapes & frames', `<path d="M3 4L157 2l-3 9 4 9-4 9 3 9L5 40l3-9-5-9 5-9z" fill="#c9dcf2" opacity=".85"/>${Array.from({ length: 10 }, (_, i) => `<rect x="${8 + i * 15}" y="${i % 2 ? 20 : 4}" width="15" height="16" fill="#7fa8d6" opacity=".5"/>`).join('')}`, 160, 42],
  ['frame', 'Gold frame', 'Tapes & frames', `<rect x="4" y="4" width="92" height="92" fill="none" stroke="#c9a24b" stroke-width="4"/><rect x="10" y="10" width="80" height="80" fill="none" stroke="#c9a24b" stroke-width="1.5"/>`],
  ['frame-scallop', 'Scallop frame', 'Tapes & frames', `<g fill="none" stroke="#e58aa6" stroke-width="3">${Array.from({ length: 9 }, (_, i) => `<circle cx="${10 + i * 10}" cy="8" r="5"/><circle cx="${10 + i * 10}" cy="92" r="5"/><circle cx="8" cy="${10 + i * 10}" r="5"/><circle cx="92" cy="${10 + i * 10}" r="5"/>`).join('')}</g>`],
]

const label = (text: string, group: string, bg: string): Sticker => {
  const w = Math.round(text.length * 13 + 40)
  return {
    id: `label-${text.toLowerCase().replace(/ /g, '-')}`, name: text, group, ratio: w / 48,
    src: svg(`<rect x="2" y="2" width="${w - 4}" height="44" rx="8" fill="${bg}" stroke="#fff" stroke-width="3"/><text x="${w / 2}" y="31" text-anchor="middle" font-family="Verdana,sans-serif" font-weight="bold" font-size="16" fill="#5a2a3c">${text.toUpperCase().replace('&', '&amp;')}</text>`, w, 48),
  }
}

export const STICKERS: Sticker[] = [
  ...art.map(([id, name, group, body, w = 100, h = 100]) => ({ id, name, group, ratio: w / h, src: svg(body, w, h) })),
  label('Glow Up', 'Glow up', '#ffe45c'), label('That Girl Era', 'Glow up', '#bcd8ff'), label('Main Character', 'Glow up', '#ffb3cc'),
  label('Soft Life', 'Glow up', '#e4d6fb'), label('Self Love', 'Glow up', '#ffd9e6'), label('Manifesting', 'Glow up', '#ffffff'),
  label('Made of Dreams', 'Glow up', '#f6efe7'), label('Study Mode', 'Study', '#d7e6d0'), label('Dream Big', 'Study', '#fff0a6'),
]
export const stickerById = new Map(STICKERS.map((s) => [s.id, s]))
export const EMOJIS = ['✨', '💸', '✈️', '🌷', '🍓', '🎀', '🦋', '☁️', '📚', '💌', '🧿', '⭐', '♡', '💻', '🏡', '🧘', '💃', '☕', '🎓', '🌙']
