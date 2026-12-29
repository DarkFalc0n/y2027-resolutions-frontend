import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import BoardPage from './pages/BoardPage'
import HomePage from './pages/HomePage'

function NotFoundPage() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <h1 className="text-xl font-semibold text-slate-900">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600">The page you are looking for does not exist.</p>
      <Link
        to="/"
        className="mt-5 inline-flex items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
      >
        Back to home
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4">
            <Link to="/" className="text-lg font-semibold tracking-tight text-slate-900">
              Boards
            </Link>
            <span className="text-sm text-slate-500">Anonymous suggestion boards</span>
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
    </BrowserRouter>
  )
}
