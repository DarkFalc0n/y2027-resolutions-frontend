import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { addSuggestion, ApiError, deleteSuggestion, getBoard, renameBoard } from '../api'
import CopyButton from '../components/CopyButton'
import { formatDate } from '../lib/format'
import { readOwnSuggestions, writeOwnSuggestions } from '../lib/ownSuggestions'
import type { Board } from '../types'

const inputClass =
  'block w-full rounded-md border border-white/15 bg-plum-950 px-3 py-2 text-sm text-white shadow-sm placeholder:text-white/30 focus:border-fest-lime focus:outline-none focus:ring-2 focus:ring-fest-lime/20'

const primaryButtonClass =
  'inline-flex items-center justify-center rounded-md bg-fest-lime px-4 py-2 text-sm font-bold text-plum-950 shadow-sm transition hover:bg-fest-yellow disabled:cursor-not-allowed disabled:opacity-60'

const secondaryButtonClass =
  'inline-flex items-center justify-center rounded-md border border-white/15 bg-plum-750 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60'

const cardClass =
  'rounded-xl border border-white/15 bg-plum-800/95 p-6 shadow-xl shadow-black/40'

interface LocationState {
  claimUrl?: string
  created?: boolean
}

export default function BoardPage() {
  const { slug } = useParams<{ slug: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const claimUrl = (location.state as LocationState | null)?.claimUrl ?? null

  const [board, setBoard] = useState<Board | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<{ message: string; status: number } | null>(null)

  const [content, setContent] = useState('')
  const [authorName, setAuthorName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [suggestionError, setSuggestionError] = useState<string | null>(null)

  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [savingTitle, setSavingTitle] = useState(false)
  const [titleError, setTitleError] = useState<string | null>(null)

  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!slug) return
    try {
      const data = await getBoard(slug)
      // Admins receive every suggestion from the API; non-admins only ever
      // get an empty list, so restore just the ones this browser submitted.
      setBoard(
        data.isAdmin ? data : { ...data, suggestions: readOwnSuggestions(slug) },
      )
      setLoadError(null)
    } catch (error) {
      setLoadError({
        status: error instanceof ApiError ? error.status : 0,
        message: error instanceof Error ? error.message : 'Could not load this board.',
      })
    }
  }, [slug])

  useEffect(() => {
    setBoard(null)
    setLoadError(null)
    setLoading(true)
    setContent('')
    setAuthorName('')
    setSuggestionError(null)
    setListError(null)
    setEditingTitle(false)
    setTitleError(null)

    void load().finally(() => setLoading(false))
  }, [load])

  function retry() {
    setLoading(true)
    setLoadError(null)
    void load().finally(() => setLoading(false))
  }

  function dismissClaimNotice() {
    navigate(location.pathname, { replace: true, state: null })
  }

  async function handleAddSuggestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!slug) return

    const trimmedContent = content.trim()
    if (!trimmedContent) {
      setSuggestionError('Please write a suggestion first.')
      return
    }
    if (trimmedContent.length > 500) {
      setSuggestionError('Suggestions can be at most 500 characters.')
      return
    }

    setSubmitting(true)
    setSuggestionError(null)

    try {
      const created = await addSuggestion(slug, trimmedContent, authorName.trim())
      const entry = { ...created, created_at: new Date().toISOString() }
      if (board && !board.isAdmin) {
        writeOwnSuggestions(slug, [entry, ...board.suggestions])
      }
      setBoard((current) =>
        current ? { ...current, suggestions: [entry, ...current.suggestions] } : current,
      )
      setContent('')
    } catch (error) {
      setSuggestionError(error instanceof Error ? error.message : 'Could not post the suggestion.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!slug) return

    const trimmed = titleDraft.trim()
    if (!trimmed) {
      setTitleError('Title cannot be empty.')
      return
    }
    if (trimmed.length > 100) {
      setTitleError('Title can be at most 100 characters.')
      return
    }

    setSavingTitle(true)
    setTitleError(null)

    try {
      const updated = await renameBoard(slug, trimmed)
      setBoard((current) => (current ? { ...current, title: updated.title } : current))
      setEditingTitle(false)
    } catch (error) {
      setTitleError(error instanceof Error ? error.message : 'Could not rename the board.')
    } finally {
      setSavingTitle(false)
    }
  }

  async function handleDelete(suggestionId: string) {
    if (!slug) return
    if (!window.confirm('Delete this suggestion? This cannot be undone.')) return

    setDeletingId(suggestionId)
    setListError(null)

    try {
      await deleteSuggestion(slug, suggestionId)
      setBoard((current) =>
        current
          ? {
              ...current,
              suggestions: current.suggestions.filter((suggestion) => suggestion.id !== suggestionId),
            }
          : current,
      )
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'Could not delete the suggestion.')
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) {
    return <p className="py-12 text-center text-sm text-ink-muted">Loading board…</p>
  }

  if (!board) {
    const notFound = loadError?.status === 404
    return (
      <div className={cardClass}>
        <h1 className="font-display text-2xl font-black tracking-[1.25px] text-white">
          {notFound ? 'Board not found' : 'Could not load board'}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          {notFound
            ? 'This board does not exist or the link is incorrect.'
            : (loadError?.message ?? 'Something went wrong.')}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {!notFound && (
            <button type="button" onClick={retry} className={primaryButtonClass}>
              Try again
            </button>
          )}
          <Link to="/" className={secondaryButtonClass}>
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  const shareUrl = `${window.location.origin}/b/${board.slug}`

  return (
    <div className="space-y-6">
      {claimUrl && (
        <section className="rounded-xl border border-fest-yellow/40 bg-plum-800/95 p-4 text-sm text-white shadow-lg shadow-black/30">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-fest-yellow">Save your admin link</p>
              <p className="mt-1 text-ink-muted">
                Your browser is now an admin of this board. Keep this link safe — anyone with it
                can rename the board and delete suggestions. Use this like to access the board from another device or browser.
              </p>
              <code className="mt-2 block break-all rounded-md bg-plum-950 px-2 py-1 font-mono text-xs text-fest-yellow">
                {claimUrl}
              </code>
              <div className="mt-3">
                <CopyButton
                  text={claimUrl}
                  label="Copy admin link"
                  copiedLabel="Copied!"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={dismissClaimNotice}
              className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-ink-muted hover:bg-white/10 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      <header>
        {editingTitle ? (
          <form onSubmit={handleRename} className="flex flex-wrap items-start gap-2">
            <div className="min-w-0 flex-1">
              <label htmlFor="board-title" className="sr-only">
                Board title
              </label>
              <input
                id="board-title"
                type="text"
                autoFocus
                maxLength={100}
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.target.value)}
                className={inputClass}
              />
            </div>
            <button type="submit" disabled={savingTitle} className={primaryButtonClass}>
              {savingTitle ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingTitle(false)
                setTitleError(null)
              }}
              disabled={savingTitle}
              className={secondaryButtonClass}
            >
              Cancel
            </button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h1 className="break-words font-display text-3xl font-black tracking-[1.25px] text-white sm:text-4xl">
                {board.title}
              </h1>
              {board.isAdmin && (
                <span className="rounded-full bg-fest-blue px-2.5 py-0.5 text-xs font-bold text-white">
                  Admin
                </span>
              )}
            </div>
            {board.isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(board.title)
                  setTitleError(null)
                  setEditingTitle(true)
                }}
                className={secondaryButtonClass}
              >
                Rename
              </button>
            )}
          </div>
        )}

        {titleError && (
          <p role="alert" className="mt-2 text-sm text-fest-pink">
            {titleError}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <span>Share link</span>
          <code className="rounded bg-plum-950 px-2 py-0.5 font-mono text-xs text-fest-lime">
            /b/{board.slug}
          </code>
          <CopyButton text={shareUrl} label="Copy link" />
        </div>
      </header>

      {!board.isAdmin && (
        <section className={cardClass}>
          <h2 className="font-display text-xl font-black tracking-[1.25px] text-fest-lime">Add a suggestion</h2>

          <form onSubmit={handleAddSuggestion} className="mt-4 space-y-4">
            <div>
              <label htmlFor="suggestion-content" className="block text-sm font-medium text-white/90">
                Suggestion
              </label>
              <textarea
                id="suggestion-content"
                name="content"
                rows={3}
                required
                maxLength={500}
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="What should I do?"
                className={`mt-1.5 ${inputClass}`}
              />
              <p className="mt-1 text-right text-xs text-ink-muted">{content.length}/500</p>
            </div>

            <div>
              <label htmlFor="suggestion-author" className="block text-sm font-medium text-white/90">
                Your name <span className="font-normal text-white/40">(optional)</span>
              </label>
              <input
                id="suggestion-author"
                name="authorName"
                type="text"
                maxLength={50}
                value={authorName}
                onChange={(event) => setAuthorName(event.target.value)}
                placeholder="Anonymous"
                className={`mt-1.5 ${inputClass}`}
              />
            </div>

            {suggestionError && (
              <p role="alert" className="text-sm text-fest-pink">
                {suggestionError}
              </p>
            )}

            <button type="submit" disabled={submitting} className={primaryButtonClass}>
              {submitting ? 'Posting…' : 'Post suggestion'}
            </button>
          </form>
        </section>
      )}

      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-black tracking-[1.25px] text-white">
            Create your own board
          </h2>
          <Link to="/" className={primaryButtonClass}>
            Go
          </Link>
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-black tracking-[1.25px] text-white">
          {board.isAdmin ? 'Suggestions' : 'Your suggestions'}{' '}
          <span className="text-sm font-normal text-ink-muted">({board.suggestions.length})</span>
        </h2>

        {!board.isAdmin && (
          <p className="mb-3 text-sm text-ink-muted">
            Only your own suggestions are shown here.
          </p>
        )}

        {listError && (
          <p
            role="alert"
            className="mb-3 rounded-md bg-fest-pink/15 px-3 py-2 text-sm text-fest-pink"
          >
            {listError}
          </p>
        )}

        {board.suggestions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/20 bg-plum-800/80 p-8 text-center text-sm text-ink-muted">
            {board.isAdmin
              ? 'No suggestions yet.'
              : 'You have not submitted any suggestions yet. Add one above.'}
          </p>
        ) : (
          <ul className="space-y-3">
            {board.suggestions.map((suggestion) => (
              <li
                key={suggestion.id}
                className="rounded-xl border border-white/15 bg-plum-800/95 p-4 shadow-lg shadow-black/30"
              >
                <p className="whitespace-pre-wrap break-words text-white">
                  {suggestion.content}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
                  <span className="min-w-0">
                    <span className="font-medium text-white/90">
                      {suggestion.author_name || 'Anonymous'}
                    </span>
                    {suggestion.created_at ? ` · ${formatDate(suggestion.created_at)}` : ''}
                  </span>
                  {board.isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(suggestion.id)}
                      disabled={deletingId === suggestion.id}
                      className="shrink-0 rounded-md px-2 py-1 text-xs font-bold text-fest-pink transition hover:bg-fest-pink/10 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {deletingId === suggestion.id ? 'Deleting…' : 'Delete'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
