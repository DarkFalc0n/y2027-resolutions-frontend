import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { createBoard, resolveApiUrl } from '../api'

const inputClass =
  'mt-1.5 block w-full rounded-md border border-white/15 bg-plum-950 px-3 py-2 text-sm text-white shadow-sm placeholder:text-white/30 focus:border-fest-lime focus:outline-none focus:ring-2 focus:ring-fest-lime/20'

const cardClass =
  'rounded-xl border border-white/15 bg-plum-800/95 p-6 shadow-xl shadow-black/40'

export default function HomePage() {
  const navigate = useNavigate()

  const [title, setTitle] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const [openInput, setOpenInput] = useState('')

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedTitle = title.trim()
    const trimmedName = ownerName.trim()

    if (!trimmedTitle) {
      setCreateError('Please enter a board title.')
      return
    }
    if (!trimmedName) {
      setCreateError('Please enter your name.')
      return
    }
    if (trimmedName.length > 50) {
      setCreateError('Your name can be at most 50 characters.')
      return
    }

    setCreating(true)
    setCreateError(null)

    try {
      const board = await createBoard(trimmedTitle, trimmedName)
      const claimUrl = resolveApiUrl(board.claimUrl)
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
              <h1 className="font-display text-4xl font-black tracking-[1.25px] text-white sm:text-5xl">Suggestion boards</h1>
        <p className="mt-2 text-ink-muted">
          Create a board, share the link, and collect anonymous suggestions.
        </p>
      </div>

      <section className={cardClass}>
        <h2 className="font-display text-xl font-black tracking-[1.25px] text-fest-lime">Create a board</h2>
        <p className="mt-1 text-sm text-ink-muted">
          You will be able to rename the board and moderate suggestions from this browser.
        </p>

        <form onSubmit={handleCreate} className="mt-4 space-y-4">
          <div>
            <label htmlFor="board-title" className="block text-sm font-medium text-white/90">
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

          <div>
            <label htmlFor="owner-name" className="block text-sm font-medium text-white/90">
              Your name
            </label>
            <input
              id="owner-name"
              name="name"
              type="text"
              required
              maxLength={50}
              autoComplete="name"
              value={ownerName}
              onChange={(event) => setOwnerName(event.target.value)}
              placeholder="e.g. Alex"
              className={inputClass}
            />
          </div>

          {createError && (
            <p role="alert" className="text-sm text-fest-pink">
              {createError}
            </p>
          )}

          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center rounded-md bg-fest-lime px-4 py-2 text-sm font-bold text-plum-950 shadow-sm transition hover:bg-fest-yellow disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? 'Creating…' : 'Create board'}
          </button>
        </form>
      </section>

      <section className={cardClass}>
        <h2 className="font-display text-xl font-black tracking-[1.25px] text-fest-lime">Open an existing board</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Paste a board link or enter its board ID.
        </p>

        <form onSubmit={handleOpen} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="open-board" className="block text-sm font-medium text-white/90">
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
            className="inline-flex items-center justify-center rounded-md border border-white/15 bg-plum-750 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Open board
          </button>
        </form>
      </section>
    </div>
  )
}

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
