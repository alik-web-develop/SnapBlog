const DRAFT_KEY = 'snapblog.creation-draft.v1'

export function calculateReadingTime(content) {
  const words = String(content).trim().split(/\s+/).filter(Boolean).length
  const minutes = Math.max(1, Math.ceil(words / 200))
  return `${minutes} min read`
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

export function clearCreationDraft() {
  window.localStorage.removeItem(DRAFT_KEY)
}
