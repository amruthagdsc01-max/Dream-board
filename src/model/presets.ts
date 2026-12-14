import type { Category, FormatId, Page, Palette } from './types'

export interface Format { id: FormatId; name: string; hint: string; w: number; h: number; px: [number, number]; mm?: [number, number] }
export const FORMATS: Record<FormatId, Format> = {
  phone: { id: 'phone', name: 'Phone', hint: '9:16 wallpaper', w: 1080, h: 1920, px: [1080, 1920] },
  laptop: { id: 'laptop', name: 'Laptop', hint: '16:9 wallpaper', w: 1920, h: 1080, px: [3840, 2160] },
  a4: { id: 'a4', name: 'A4 Print', hint: 'portrait, 300 DPI', w: 1240, h: 1754, px: [2480, 3508], mm: [210, 297] },
  a3: { id: 'a3', name: 'A3 Print', hint: 'landscape, 300 DPI', w: 1754, h: 1240, px: [4961, 3508], mm: [420, 297] },
}

export interface Theme { id: string; name: string; palette: Palette; pattern: Page['pattern']; heading: string; script: string; decor: string[] }
const t = (id: string, name: string, c: string[], pattern: Page['pattern'], decor: string, heading = 'Playfair Display', script = 'Dancing Script'): Theme =>
  ({ id, name, palette: { bg: c[0], paper: c[1], card: c[2], accent: c[3], ink: c[4] }, pattern, decor: decor.split(' '), heading, script })

export const THEMES: Theme[] = [
  //                                             background  paper      card       accent     ink
  t('pink', 'Baby Pink & White', ['#F8DDE7', '#FFF8FA', '#FFFFFF', '#C77D9B', '#6B3A4C'], 'dots', 'bow heart sparkle butterfly'),
  t('coquette', 'Coquette Bows', ['#FFF1F4', '#FFFFFF', '#F4C2D7', '#B4536F', '#5C2638'], 'lines', 'bow ribbon lace envelope', 'Cormorant Garamond'),
  t('beige', 'Minimal Beige', ['#EFE7DC', '#FBF7F1', '#FFFFFF', '#8C6A4F', '#3F3129'], 'plain', 'sparkle flower tape-beige', 'Cormorant Garamond', 'Caveat'),
  t('clean', 'Clean Girl', ['#F6F3EE', '#FFFFFF', '#E9E4DB', '#7A8B6F', '#2F332C'], 'plain', 'sparkle flower cloud'),
  t('lavender', 'Lavender Dreams', ['#E9E0F7', '#FBF9FF', '#FFFFFF', '#8566B8', '#3D2F5B'], 'dots', 'butterfly star sparkle cloud'),
  t('blue', 'Pastel Blue', ['#DCEBF8', '#F8FBFF', '#FFFFFF', '#4F82B8', '#23405E'], 'grid', 'cloud star airplane sparkle'),
  t('academia', 'Dark Academia', ['#2B221C', '#EADFCB', '#D9C8A9', '#8A3B2E', '#2E231B'], 'lines', 'books pen envelope gradcap', 'Cormorant Garamond', 'Caveat'),
  t('luxury', 'Luxury & Gold', ['#14110D', '#F7F0DF', '#FFFCF4', '#A8822F', '#2A2216'], 'plain', 'star sparkle frame', 'Playfair Display'),
  t('scrapbook', 'Scrapbook Journal', ['#E9D9C3', '#FFFDF6', '#F6D9C9', '#B9624A', '#4A3226'], 'grid', 'tape-pink tape-beige flower envelope', 'Playfair Display', 'Caveat'),
  t('mono', 'Black & White', ['#FFFFFF', '#F2F2F2', '#111111', '#555555', '#141414'], 'plain', 'sparkle star'),
]
export const themeById = (id: string) => THEMES.find((x) => x.id === id) ?? THEMES[0]

export const DEFAULT_CATEGORIES: Category[] = [
  'Money & Abundance 💸', 'Career & Success 💻', 'Health & Fitness 🧘', 'Travel & Adventures ✈️', 'Things I Want to Buy 🛍️',
  'Love & Relationships ♡', 'Learning & Personal Growth 📚', 'Friends & Family 🫶', 'Dance & Passion 💃', 'Food & Little Joys 🍓',
  'Spirituality & Inner Peace', 'Home & Lifestyle', 'Hobbies & Creativity', 'Personal Goals', 'Little Dreams',
].map((name, i) => ({ id: `c${i + 1}`, name }))

export const AFFIRMATIONS: Record<string, string[]> = {
  Money: ['Money flows to me easily.', 'I attract abundance and financial freedom.', 'I am capable of creating wealth.', 'My savings grow every month.'],
  Career: ['I attract amazing opportunities.', 'I am building the career of my dreams.', 'Success comes from my consistent efforts.', 'I am ready for the next level.'],
  Health: ['I am healthy, happy and glowing.', 'My body is strong and beautiful.', 'I prioritize my well-being.', 'Rest is part of my progress.'],
  Love: ['I attract genuine and healthy relationships.', 'I am surrounded by love and kindness.', 'I give and receive love freely.'],
  'Personal growth': ['I am becoming the best version of myself.', 'I am disciplined, confident and consistent.', 'Everything is working out beautifully.', 'I learn something new every day.'],
  General: ['This is my year.', 'Dream it. Believe it. Become it.', 'Everything I desire is finding its way to me.', 'I deserve beautiful things.', 'My future is exciting.'],
}

export interface Template { id: string; name: string; theme: string; title: string; subtitle: string; slots: number; notes: string[]; stickers: string[] }
const tp = (id: string, name: string, theme: string, title: string, subtitle: string, slots: number, stickers: string, notes: string[]): Template =>
  ({ id, name, theme, title, subtitle, slots, notes, stickers: stickers.split(' ') })

export const TEMPLATES: Template[] = [
  tp('glow', 'Glow Up', 'pink', 'My Glow Up', 'Becoming her, one day at a time', 14, 'bow sparkle label-glow-up butterfly', ['I choose myself every day.', 'I am healthy, happy and glowing.', 'Soft, strong and consistent.']),
  tp('career', 'Dream Career Board', 'clean', 'Dream Career', 'The work I was made for', 10, 'sparkle label-main-character books', ['I attract amazing opportunities.', 'Success comes from my consistent efforts.']),
  tp('travel', 'Travel Bucket List', 'blue', 'Places I Will Go', 'My passport is waiting', 16, 'airplane passport suitcase map postcard', ['The world is full of possibilities.', 'Collect moments, not things.']),
  tp('money', 'Financial Freedom', 'luxury', 'Financial Freedom', 'Building wealth with intention', 9, 'star sparkle frame', ['Money flows to me easily.', 'I am capable of creating wealth.']),
  tp('thatgirl', 'That Girl Era', 'coquette', 'That Girl Era', 'Main character energy only', 14, 'bow ribbon label-that-girl-era heart', ['I deserve beautiful things.', 'My future is exciting.']),
  tp('soft', 'Soft Life', 'lavender', 'Soft Life', 'Peace, ease and pretty mornings', 12, 'cloud butterfly label-soft-life flower', ['Everything is working out beautifully.', 'Rest is part of my progress.']),
  tp('couple', 'Couple Vision Board', 'beige', 'Our Year Together', 'Two people, one beautiful plan', 12, 'heart envelope sparkle', ['We are surrounded by love.', 'We grow together.']),
  tp('student', 'Student Goals', 'scrapbook', 'Study Season', 'Small steps, big results', 11, 'books notebook pen gradcap label-study-mode', ['I learn something new every day.', 'I am disciplined, confident and consistent.']),
  tp('family', 'Family Dreams', 'scrapbook', 'Our Family Dreams', 'Together is our favourite place', 13, 'heart flower envelope tape-beige', ['Our home is full of laughter.', 'We make time for each other.']),
  tp('fitness', 'Fitness & Wellness', 'clean', 'Strong & Well', 'Showing up for myself', 10, 'sparkle flower label-self-love', ['My body is strong and beautiful.', 'I prioritize my well-being.']),
  tp('life', 'Life in Pictures', 'mono', 'Life in Pictures', 'Moments worth keeping and chasing', 24, 'sparkle star', ['This is my year.']),
]
