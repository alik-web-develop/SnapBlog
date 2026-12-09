import apiClient from './apiClient.js'

export function validateLoginInput(email, password) {
  const errors = {}
  const normalizedEmail = email.trim()

  if (!normalizedEmail) errors.email = 'Email is required.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    errors.email = 'Enter a valid email address.'
  }

  if (!password) errors.password = 'Password is required.'
  return errors
}

export function validateRegistrationInput(form) {
  const errors = {}
  const username = form.username.trim()
  const email = form.email.trim()

  if (!/^[-A-Za-z0-9_]{3,24}$/.test(username)) {
    errors.username = 'Use 3–24 letters, numbers, underscores or hyphens.'
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    errors.email = 'Enter a valid email address.'
  }
  if (form.password.length < 12 || form.password.length > 128) {
    errors.password = 'Password must contain 12–128 characters.'
  }
  if (form.confirmPassword !== form.password) errors.confirmPassword = 'Passwords must match.'
  if (form.displayName && (form.displayName.trim().length < 2 || form.displayName.trim().length > 50)) {
    errors.displayName = 'Display name must contain 2–50 characters.'
  }

  return errors
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/auth/me')
  return response.data.user
}

export async function loginAccount(credentials) {
  const response = await apiClient.post('/auth/login', credentials)
  return response.data.user
}

export async function registerAccount(account) {
  const response = await apiClient.post('/auth/register', account)
  return response.data.user
}

export async function logoutAccount() {
  await apiClient.post('/auth/logout', {})
}

export async function saveUserProfile(profile) {
  const response = await apiClient.patch('/users/me', profile)
  return response.data.user
}
