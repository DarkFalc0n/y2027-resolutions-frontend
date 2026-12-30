import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Pencil, Trash2, X } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  addSuggestion,
  ApiError,
  deleteSuggestion,
  getBoard,
  getSuggestions,
  renameBoard,
} from '../api'
import CopyButton from '../components/CopyButton'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '../components/ui/pagination'
import { formatDate } from '../lib/format'
import { readOwnSuggestions, writeOwnSuggestions } from '../lib/ownSuggestions'
import type { Board } from '../types'

const inputClass =
  'block w-full rounded-md border border-white/15 bg-plum-950 px-3 py-2 text-sm text-white shadow-sm placeholder:text-white/30 focus:border-fest-lime focus:outline-none focus:ring-2 focus:ring-fest-lime/20'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-md bg-fest-lime px-4 py-2 text-sm font-bold text-plum-950 shadow-sm transition hover:bg-fest-yellow disabled:cursor-not-allowed disabled:opacity-60'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-md border border-white/15 bg-plum-750 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60'

const cardClass =
  'rounded-xl border border-white/15 bg-plum-800/95 p-6 shadow-xl shadow-black/40'

const SUGGESTIONS_PER_PAGE = 10

type PageItem = number | 'ellipsis'

function getPageItems(currentPage: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis', totalPages]
  }
  if (currentPage >= totalPages - 3) {
    return [
      1,
      'ellipsis',
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ]
  }
  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages]
}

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

  const [suggestionsPage, setSuggestionsPage] = useState(1)
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const suggestionsSectionRef = useRef<HTMLElement | null>(null)
  const suggestionsRequestRef = useRef(0)

  const load = useCallback(async () => {
    if (!slug) return
    try {
      const data = await getBoard(slug, 1, SUGGESTIONS_PER_PAGE)
      // Admins receive one backend-paginated page of suggestions; non-admins
      // only ever get an empty list, so restore just this browser's own ones.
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
    suggestionsRequestRef.current += 1
    setBoard(null)
    setLoadError(null)
    setLoading(true)
    setContent('')
    setAuthorName('')
    setSuggestionError(null)
    setListError(null)
    setEditingTitle(false)
    setTitleError(null)
    setSuggestionsPage(1)
    setLoadingSuggestions(false)
    setDeletingId(null)

    void load().finally(() => setLoading(false))
  }, [load])

  function scrollToSuggestions() {
    window.requestAnimationFrame(() => {
      suggestionsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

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
      setSuggestionsPage(1)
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
      setBoard((current) =>
        current ? { ...current, title: updated.title, edited: updated.edited } : current,
      )
      setEditingTitle(false)
    } catch (error) {
      setTitleError(error instanceof Error ? error.message : 'Could not rename the board.')
    } finally {
      setSavingTitle(false)
    }
  }

  async function fetchSuggestionsPage(page: number, fallbackError: string) {
    if (!slug) return false
    const requestId = ++suggestionsRequestRef.current
    setLoadingSuggestions(true)
    setListError(null)

    try {
      const data = await getSuggestions(slug, page, SUGGESTIONS_PER_PAGE)
      if (requestId !== suggestionsRequestRef.current) return false

      setBoard((current) =>
        current
          ? { ...current, suggestions: data.suggestions, pagination: data.pagination }
          : current,
      )
      setSuggestionsPage(data.pagination.page)
      return true
    } catch (error) {
      if (requestId !== suggestionsRequestRef.current) return false
      setListError(error instanceof Error ? error.message : fallbackError)
      return false
    } finally {
      if (requestId === suggestionsRequestRef.current) setLoadingSuggestions(false)
    }
  }

  async function handleDelete(suggestionId: string) {
    if (!slug || !board || loadingSuggestions || deletingId !== null) return
    if (!window.confirm('Delete this suggestion? This cannot be undone.')) return

    setDeletingId(suggestionId)
    setListError(null)

    try {
      await deleteSuggestion(slug, suggestionId)
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'Could not delete the suggestion.')
      setDeletingId(null)
      return
    }

    const totalPages = Math.max(1, board.pagination.totalPages)
    const currentPageNumber = Math.min(suggestionsPage, totalPages)
    const remainingTotal = Math.max(0, board.pagination.total - 1)
    const lastPage = Math.max(1, Math.ceil(remainingTotal / SUGGESTIONS_PER_PAGE))
    const targetPage = Math.min(currentPageNumber, lastPage)

    const loaded = await fetchSuggestionsPage(
      targetPage,
      'Suggestion deleted, but suggestions could not be refreshed.',
    )
    if (loaded && targetPage !== currentPageNumber) scrollToSuggestions()
    setDeletingId(null)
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

  const isAdmin = board.isAdmin
  const totalSuggestions = isAdmin ? board.pagination.total : board.suggestions.length
  const totalPages = isAdmin
    ? Math.max(1, board.pagination.totalPages)
    : Math.max(1, Math.ceil(totalSuggestions / SUGGESTIONS_PER_PAGE))
  const currentPage = Math.min(suggestionsPage, totalPages)
  const pageSize = isAdmin ? board.pagination.limit : SUGGESTIONS_PER_PAGE
  const pageStartIndex = (currentPage - 1) * pageSize
  const visibleSuggestions = isAdmin
    ? board.suggestions
    : board.suggestions.slice(pageStartIndex, pageStartIndex + pageSize)
  const rangeStart = totalSuggestions === 0 ? 0 : pageStartIndex + 1
  const rangeEnd = Math.min(pageStartIndex + pageSize, totalSuggestions)
  const pageItems = getPageItems(currentPage, totalPages)
  const paginationBusy = loadingSuggestions || deletingId !== null

  async function goToPage(page: number) {
    if (!board || paginationBusy) return
    const nextPage = Math.min(Math.max(page, 1), totalPages)
    if (nextPage === currentPage) return

    if (!board.isAdmin) {
      setSuggestionsPage(nextPage)
      scrollToSuggestions()
      return
    }

    const loaded = await fetchSuggestionsPage(nextPage, 'Could not load suggestions.')
    if (loaded) scrollToSuggestions()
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
                can rename the board and delete suggestions. Use it to access the board from another device or browser.
              </p>
              <code className="mt-2 block break-all rounded-md bg-plum-950 px-2 py-1 font-mono text-xs text-fest-yellow">
                {claimUrl}
              </code>
              <div className="mt-3">
                <CopyButton
                  text={claimUrl}
                  label="Copy admin link"
                  copiedLabel="Copied!"
                  onCopied={dismissClaimNotice}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={dismissClaimNotice}
              aria-label="Dismiss"
              title="Dismiss"
              className="shrink-0 rounded-md p-1.5 text-ink-muted transition hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      <header>
        <p className="break-words text-sm text-ink-muted">
          {board.name}'s board
        </p>
        {editingTitle ? (
          <form onSubmit={handleRename} className="mt-1.5 flex flex-wrap items-start gap-2">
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
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                <h1 className="min-w-0 break-words font-display text-2xl font-black tracking-[1.25px] text-white sm:text-4xl">
                  {board.title}
                </h1>
                {board.edited && (
                  <span className="whitespace-nowrap text-xs font-normal text-ink-muted opacity-70">
                    (edited)
                  </span>
                )}
              </div>
              {board.isAdmin && (
                <span className="mt-2 inline-flex rounded-full bg-fest-pink px-2.5 py-0.5 text-xs font-bold text-white">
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
                aria-label="Rename board"
                title="Rename board"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-white/15 bg-plum-750 px-2.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
              >
                <Pencil className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Rename</span>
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

      {!board.isAdmin && (
        <section className={cardClass}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-black tracking-[1.25px] text-white">
              Create your own board
            </h2>
            <Link to="/" className={primaryButtonClass}>
              Go
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      <section ref={suggestionsSectionRef} className="scroll-mt-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-black tracking-[1.25px] text-white">
            {board.isAdmin ? 'Suggestions' : 'Your suggestions'}{' '}
            <span className="text-sm font-normal text-ink-muted">({totalSuggestions})</span>
          </h2>
          {totalPages > 1 && (
            <span className="text-xs text-ink-muted">
              Page {currentPage} of {totalPages}
            </span>
          )}
        </div>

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

        {totalSuggestions === 0 ? (
          <p className="rounded-xl border border-dashed border-white/20 bg-plum-800/80 p-8 text-center text-sm text-ink-muted">
            {board.isAdmin
              ? 'No suggestions yet.'
              : 'You have not submitted any suggestions yet. Add one above.'}
          </p>
        ) : (
          <>
            <ul className="space-y-3">
              {visibleSuggestions.map((suggestion) => (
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
                        disabled={paginationBusy}
                        aria-label="Delete suggestion"
                        title="Delete suggestion"
                        className="shrink-0 rounded-md p-1.5 text-fest-pink transition hover:bg-fest-pink/10 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {totalPages > 1 && (
              <div className="mt-6 flex flex-col items-center gap-2">
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        onClick={() => goToPage(currentPage - 1)}
                        disabled={paginationBusy || currentPage === 1}
                      />
                    </PaginationItem>
                    {pageItems.map((item, index) =>
                      item === 'ellipsis' ? (
                        <PaginationItem key={`ellipsis-${index}`}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      ) : (
                        <PaginationItem key={item}>
                          <PaginationLink
                            isActive={item === currentPage}
                            aria-label={`Go to page ${item}`}
                            disabled={paginationBusy}
                            onClick={() => goToPage(item)}
                          >
                            {item}
                          </PaginationLink>
                        </PaginationItem>
                      ),
                    )}
                    <PaginationItem>
                      <PaginationNext
                        onClick={() => goToPage(currentPage + 1)}
                        disabled={paginationBusy || currentPage === totalPages}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
                <p className="text-xs text-ink-muted" aria-live="polite">
                  {loadingSuggestions
                    ? 'Loading suggestions…'
                    : `Showing ${rangeStart}–${rangeEnd} of ${totalSuggestions} suggestions`}
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
