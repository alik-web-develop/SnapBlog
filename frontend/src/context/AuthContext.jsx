import { useState } from 'react'
import { demoProfile, createDemoSession } from '../services/authService.js'
import {
  clearDemoSession,
  loadDemoProfile,
  loadDemoSession,
  saveDemoProfile,
  saveDemoSession,
} from '../services/authStorage.js'
import { AuthContext } from './authContext.js'

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(() => loadDemoProfile() || demoProfile)
  const [session, setSession] = useState(() => loadDemoSession())
  const isInitializing = false

  const signInDemo = () => {
    const nextProfile = loadDemoProfile() || demoProfile
    const nextSession = createDemoSession(nextProfile)
    setProfile(nextProfile)
    setSession(nextSession)
    saveDemoProfile(nextProfile)
    saveDemoSession(nextSession)
  }

  const signOut = () => {
    setSession(null)
    clearDemoSession()
  }

  const updateProfile = (values) => {
    const nextProfile = {
      ...profile,
      displayName: values.displayName.trim(),
      username: values.username.trim(),
      bio: values.bio.trim(),
    }

    setProfile(nextProfile)
    saveDemoProfile(nextProfile)
  }

  const value = {
    user: session ? profile : null,
    isAuthenticated: Boolean(session),
    isInitializing,
    signInDemo,
    signOut,
    updateProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
