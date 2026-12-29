import type { Suggestion } from '../types'

const STORAGE_PREFIX = 'boards:own-suggestions:'

function storageKey(slug: string) {
  return `${STORAGE_PREFIX}${slug}`
}

function isSuggestion(value: unknown): value is Suggestion {
  if (value === null || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    typeof item.content === 'string' &&
    typeof item.author_name === 'string' &&
    (item.created_at === undefined || typeof item.created_at === 'string')
  )
}

/**
 * Non-admin board responses never include existing suggestions, so keep the
 * suggestions this browser submitted locally. Other visitors' suggestions are
 * never stored or shown here.
 */
export function readOwnSuggestions(slug: string): Suggestion[] {
  try {
    const raw = window.localStorage.getItem(storageKey(slug))
    if (!raw) return []

    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isSuggestion) : []
  } catch {
    return []
  }
}

export function writeOwnSuggestions(slug: string, suggestions: Suggestion[]) {
  try {
    window.localStorage.setItem(storageKey(slug), JSON.stringify(suggestions))
  } catch {
    // localStorage may be unavailable (private mode, quota); session state still works.
  }
}
