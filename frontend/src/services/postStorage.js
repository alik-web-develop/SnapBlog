const POSTS_KEY = 'snapblog.local-posts.v1'
const DRAFT_KEY = 'snapblog.creation-draft.v1'

export function calculateReadingTime(content) {
  const words = String(content).trim().split(/\s+/).filter(Boolean).length
  const minutes = Math.max(1, Math.ceil(words / 200))
  return `${minutes} min read`
}

export function loadLocalPosts() {
  try {
    const raw = window.localStorage.getItem(POSTS_KEY)
    if (!raw) return []

    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed.filter((post) =>
      post && typeof post.id === 'string' && typeof post.title === 'string'
    )
  } catch {
    return []
  }
}

export function saveLocalPosts(posts) {
  window.localStorage.setItem(POSTS_KEY, JSON.stringify(posts))
}

export function loadCreationDraft() {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    if (!raw) return null

    const draft = JSON.parse(raw)
    return draft && typeof draft === 'object' ? draft : null
  } catch {
    return null
  }
}

export function saveCreationDraft(draft) {
  window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
}

export function clearCreationDraft() {
  window.localStorage.removeItem(DRAFT_KEY)
}
