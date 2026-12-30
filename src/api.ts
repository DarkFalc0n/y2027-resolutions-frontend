import type { Board, CreatedBoard, PaginatedSuggestions } from './types'

function normalizeApiOrigin(value: string | undefined): string {
  const candidate = value?.trim()
  if (!candidate) return ''

  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    throw new Error(`VITE_API_URL must be an absolute URL, received "${candidate}".`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`VITE_API_URL must use http:// or https://, received "${candidate}".`)
  }
  return url.origin
}

const API_ORIGIN = normalizeApiOrigin(import.meta.env.VITE_API_URL)
const API_BASE = `${API_ORIGIN}/api/boards`

export function resolveApiUrl(path: string): string {
  return new URL(path, `${API_ORIGIN || window.location.origin}/`).toString()
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    })
  } catch {
    throw new ApiError('Could not reach the server. Is the backend running?', 0)
  }

  const data: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      data !== null &&
      typeof data === 'object' &&
      'error' in data &&
      typeof data.error === 'string'
        ? data.error
        : `Request failed (${response.status})`
    throw new ApiError(message, response.status)
  }

  return data as T
}

export function createBoard(title: string, name: string): Promise<CreatedBoard> {
  return request<CreatedBoard>('', {
    method: 'POST',
    body: JSON.stringify({ title, name }),
  })
}

function paginationQuery(page: number, limit: number): string {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  return `?${params.toString()}`
}

export function getBoard(slug: string, page = 1, limit = 10): Promise<Board> {
  return request<Board>(
    `/${encodeURIComponent(slug)}${paginationQuery(page, limit)}`,
  )
}

export function getSuggestions(
  slug: string,
  page = 1,
  limit = 10,
): Promise<PaginatedSuggestions> {
  return request<PaginatedSuggestions>(
    `/${encodeURIComponent(slug)}/suggestions${paginationQuery(page, limit)}`,
  )
}

export function addSuggestion(
  slug: string,
  content: string,
  authorName: string,
): Promise<{ id: string; content: string; author_name: string }> {
  return request(`/${encodeURIComponent(slug)}/suggestions`, {
    method: 'POST',
    body: JSON.stringify({ content, authorName }),
  })
}

export function renameBoard(
  slug: string,
  title: string,
): Promise<{ slug: string; title: string; edited: boolean }> {
  return request(`/${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  })
}

export function deleteSuggestion(slug: string, suggestionId: string): Promise<{ deleted: boolean }> {
  return request(
    `/${encodeURIComponent(slug)}/suggestions/${encodeURIComponent(suggestionId)}`,
    { method: 'DELETE' },
  )
}
