import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { createBoard } from '../api'

const inputClass =
  'mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20'

function extractSlug(input: string): string {
  const raw = input.trim()
  if (!raw) return ''

  const match = raw.match(/\/b\/([^/?#]+)/)
  if (match) {
    try {
      return decodeURIComponent(match[1])
    } catch {
      return match[1]
    }
  }

  return raw.replace(/^\/+|\/+$/g, '')
}

export default function HomePage() {
  const navigate = useNavigate()

  const [title, setTitle] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const [openInput, setOpenInput] = useState('')

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setCreateError('Please enter a board title.')
      return
    }

    setCreating(true)
    setCreateError(null)

    try {
      const board = await createBoard(trimmed)
      const claimUrl = new URL(board.claimUrl, window.location.origin).toString()
      navigate(`/b/${board.slug}`, { state: { claimUrl, created: true } })
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : 'Could not create the board.')
      setCreating(false)
    }
  }

  function handleOpen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const slug = extractSlug(openInput)
    if (!slug) return
    navigate(`/b/${encodeURIComponent(slug)}`)
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Suggestion boards</h1>
        <p className="mt-2 text-slate-600">
          Create a board, share the link, and collect anonymous suggestions.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Create a board</h2>
        <p className="mt-1 text-sm text-slate-600">
          You will be able to add suggestions, rename the board, and moderate it from this browser.
        </p>

        <form onSubmit={handleCreate} className="mt-4 space-y-4">
          <div>
            <label htmlFor="board-title" className="block text-sm font-medium text-slate-700">
              Board title
            </label>
            <input
              id="board-title"
              name="title"
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Team resolutions"
              className={inputClass}
            />
          </div>

          {createError && (
            <p role="alert" className="text-sm text-red-600">
              {createError}
            </p>
          )}

          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? 'Creating…' : 'Create board'}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Open an existing board</h2>
        <p className="mt-1 text-sm text-slate-600">
          Paste a board link or enter its board ID.
        </p>

        <form onSubmit={handleOpen} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="open-board" className="block text-sm font-medium text-slate-700">
              Board link or ID
            </label>
            <input
              id="open-board"
              name="board"
              type="text"
              value={openInput}
              onChange={(event) => setOpenInput(event.target.value)}
              placeholder="/b/Ab3dEf9h or Ab3dEf9h"
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            disabled={!openInput.trim()}
            className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Open board
          </button>
        </form>
      </section>
    </div>
  )
}
