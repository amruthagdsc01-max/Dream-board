# Dreamboard

**Try it: https://amruthagdsc01-max.github.io/Dream-board/**

A free vision board maker. No server and no accounts: boards and pictures are stored in the visitor's own browser.

    npm install
    npm run dev        # http://localhost:5174
    npm run build      # static site in dist/
    npm run test:e2e   # with the dev server running

## Publishing

`npm run build`, then host the `dist` folder on any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages).
No environment variables, database or server routes are needed. Use HTTPS so the phone Share button works.

## Layout

- `src/model`   types, themes, categories, affirmations, templates, stickers
- `src/store`   editor state, undo and autosave
- `src/canvas`  drawing and interaction (Konva)
- `src/lib`     picture processing, storage, arranging, export
- `src/pages`, `src/editor`  screens and panels

## Limits

- Boards live in one browser on one device. Use the backup button to move them.
- Clearing site data, or private browsing, removes them.
- HEIC photos only work in browsers that can open them (Safari).
