export interface Suggestion {
  id: string
  content: string
  author_name: string
  created_at?: string
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface PaginatedSuggestions {
  suggestions: Suggestion[]
  pagination: Pagination
}

export interface Board extends PaginatedSuggestions {
  slug: string
  title: string
  name: string
  createdAt: string
  isAdmin: boolean
  edited: boolean
}

export interface CreatedBoard {
  slug: string
  title: string
  name: string
  edited: boolean
  shareUrl: string
  claimUrl: string
}
