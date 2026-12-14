import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import Home from './pages/Home'

const Create = lazy(() => import('./pages/Create'))
const Editor = lazy(() => import('./pages/Editor'))

const FONT_SPECS = ['Playfair Display', 'Quicksand', 'Caveat', 'Cormorant Garamond', 'Dancing Script']
  .flatMap((f) => [`500 20px "${f}"`, `700 20px "${f}"`])

class Safety extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="p-10 text-center">
        <p className="font-display text-2xl">Something went wrong. Your saved boards are safe.</p>
        <button className="btn-primary mt-4" onClick={() => { location.hash = '#/'; location.reload() }}>Reload</button>
      </div>
    )
  }
}

export default function App() {
  const [hash, setHash] = useState(location.hash)
  const [fonts, setFonts] = useState(false)
  useEffect(() => {
    const change = () => setHash(location.hash)
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  // words are measured on the canvas, so fonts must be ready first
  useEffect(() => { void Promise.allSettled(FONT_SPECS.map((f) => document.fonts.load(f, 'Aa♡’'))).then(() => setFonts(true)) }, [])

  const [, route, arg] = hash.split('/')
  if (!fonts) return null
  return (
    <Safety key={route}>
      <Suspense fallback={<p className="p-10 text-center">Opening…</p>}>
        {route === 'new' ? <Create key={arg} templateId={arg} /> : route === 'edit' && arg ? <Editor key={arg} id={arg} /> : <Home />}
      </Suspense>
    </Safety>
  )
}
