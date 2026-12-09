import { useEffect, useState } from 'react'
import {
  fetchCurrentUser,
  loginAccount,
  logoutAccount,
  registerAccount,
  saveUserProfile,
} from '../services/authService.js'
import { AuthContext } from './authContext.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let isMounted = true

    fetchCurrentUser()
      .then((currentUser) => {
        if (isMounted) setUser(currentUser)
      })
      .catch((error) => {
        if (isMounted && error.response?.status !== 401) {
          setAuthError('Could not reach the SnapBlog API. Authentication will be unavailable until the backend is running.')
        }
      })
      .finally(() => {
        if (isMounted) setIsInitializing(false)
      })

    return () => {
      isMounted = false
    }
  }, [])

  const signIn = async (credentials) => {
    const authenticatedUser = await loginAccount(credentials)
    setUser(authenticatedUser)
    setAuthError('')
    return authenticatedUser
  }

  const register = async (account) => {
    const createdUser = await registerAccount(account)
    setUser(createdUser)
    setAuthError('')
    return createdUser
  }

  const signOut = async () => {
    await logoutAccount()
    setUser(null)
  }

  const updateProfile = async (profile) => {
    const updatedUser = await saveUserProfile(profile)
    setUser(updatedUser)
    return updatedUser
  }

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isInitializing,
    authError,
    signIn,
    register,
    signOut,
    updateProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
