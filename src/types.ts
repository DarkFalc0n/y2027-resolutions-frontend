export interface Suggestion {
  id: string
  content: string
  author_name: string
  created_at?: string
}

export interface Board {
  slug: string
  title: string
  createdAt: string
  isAdmin: boolean
  suggestions: Suggestion[]
}

export interface CreatedBoard {
  slug: string
  title: string
  shareUrl: string
  claimUrl: string
}
