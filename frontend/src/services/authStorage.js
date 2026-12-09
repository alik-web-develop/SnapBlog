const DEMO_SESSION_KEY = 'snapblog.demo-session.v1'
const DEMO_PROFILE_KEY = 'snapblog.demo-profile.v1'

export function loadDemoSession() {
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_KEY)
    if (!raw) return null

    const session = JSON.parse(raw)
    return session?.isDemo === true && typeof session.userId === 'string'
      ? session
      : null
  } catch {
    return null
  }
}

export function saveDemoSession(session) {
  window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session))
}

export function clearDemoSession() {
  window.localStorage.removeItem(DEMO_SESSION_KEY)
}

export function loadDemoProfile() {
  try {
    const raw = window.localStorage.getItem(DEMO_PROFILE_KEY)
    if (!raw) return null

    const profile = JSON.parse(raw)
    return profile && typeof profile.id === 'string' ? profile : null
  } catch {
    return null
  }
}

export function saveDemoProfile(profile) {
  window.localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(profile))
}
