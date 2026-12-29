import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import DotGrid from './components/DotGrid'
import BoardPage from './pages/BoardPage'
import HomePage from './pages/HomePage'

function NotFoundPage() {
  return (
    <div className="rounded-2xl border border-white/15 bg-plum-800/95 p-8 text-center shadow-2xl shadow-black/50">
      <h1 className="font-display text-2xl font-black tracking-[1.25px] text-white">Page not found</h1>
      <p className="mt-2 text-sm text-ink-muted">The page you are looking for does not exist.</p>
      <Link
        to="/"
        className="mt-5 inline-flex items-center justify-center rounded-md bg-fest-lime px-4 py-2 text-sm font-bold text-plum-950 shadow-sm transition hover:bg-fest-yellow"
      >
        Back to home
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="relative min-h-screen">
        <div className="pointer-events-none fixed inset-0 z-0">
          <DotGrid
            baseColor="#6B5585"
            activeColor="#ffffff"
            shape="circle"
            dotSize={2}
            gap={32}
            proximity={140}
            strength={0.5}
            bounce={0.25}
            tension={0.4}
            returnDuration={1.4}
            shockRadius={210}
            shockStrength={5}
            swell={0.4}
            stretch={0}
            glow={0.25}
            fade={0.5}
            intro
            opacity={0.5}
            mouseInteraction={false}
            clickShock={false}
          />
        </div>

        <div className="relative z-10 min-h-screen">
          <header className="border-b border-white/10 bg-plum-950/80 backdrop-blur">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4">
              <Link
                to="/"
                className="font-display text-xl font-black tracking-[1.25px] text-white transition hover:text-fest-lime"
              >
                Boards
              </Link>
              <span className="text-sm text-ink-muted">Anonymous suggestion boards</span>
            </div>
          </header>

          <main className="mx-auto max-w-3xl px-4 py-8">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/b/:slug" element={<BoardPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  )
}
