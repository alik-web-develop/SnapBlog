export const demoProfile = {
  id: 'demo-user',
  displayName: 'Alex Rowan',
  username: 'alex-rowan',
  bio: 'A fictional writer exploring ideas about technology and everyday life.',
  isDemo: true,
}

export function createDemoSession(profile = demoProfile) {
  return {
    isDemo: true,
    userId: profile.id,
  }
}

export function validateDemoLogin(email, password) {
  const errors = {}
  const normalizedEmail = email.trim()

  if (!normalizedEmail) errors.email = 'Email is required.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    errors.email = 'Enter a valid email address.'
  }

  if (!password) errors.password = 'Password is required.'

  return errors
}
