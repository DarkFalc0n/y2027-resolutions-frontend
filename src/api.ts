import type { Board, CreatedBoard } from './types'

const API_BASE = '/api/boards'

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

export function createBoard(title: string): Promise<CreatedBoard> {
  return request<CreatedBoard>('', {
    method: 'POST',
    body: JSON.stringify({ title }),
  })
}

export function getBoard(slug: string): Promise<Board> {
  return request<Board>(`/${encodeURIComponent(slug)}`)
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

export function renameBoard(slug: string, title: string): Promise<{ slug: string; title: string }> {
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
