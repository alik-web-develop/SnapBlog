import {
  getAuthConfig,
  getClearCookieOptions,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from '../config/auth.js'

const usernamePattern = /^[A-Za-z0-9_-]{3,24}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const allowedRegistrationFields = new Set(['username', 'email', 'password', 'displayName'])
const allowedLoginFields = new Set(['email', 'password'])

function characterCount(value) {
  return Array.from(value).length
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function hasUnexpectedFields(body, allowedFields) {
  return Object.keys(body).some((field) => !allowedFields.has(field))
}

function validationError(response, fields) {
  response.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Please correct the highlighted fields.',
      fields,
    },
  })
}

function validateRegistration(body) {
  const errors = {}
  if (!isPlainObject(body)) return { errors: { form: 'Request body must be a JSON object.' } }
  if (hasUnexpectedFields(body, allowedRegistrationFields)) {
    return { errors: { form: 'Request contains unsupported fields.' } }
  }

  const username = typeof body.username === 'string' ? body.username.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  const displayName = body.displayName === undefined
    ? username
    : typeof body.displayName === 'string' ? body.displayName.trim() : ''

  if (!usernamePattern.test(username)) errors.username = 'Use 3–24 letters, numbers, underscores or hyphens.'
  if (email.length > 254 || !emailPattern.test(email)) errors.email = 'Enter a valid email address.'
  const passwordLength = characterCount(password)
  if (passwordLength < 12 || passwordLength > 128) errors.password = 'Password must contain 12–128 characters.'
  if (characterCount(displayName) < 2 || characterCount(displayName) > 50) errors.displayName = 'Display name must contain 2–50 characters.'

  return {
    errors,
    values: {
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password,
      displayName,
    },
  }
}

function validateLogin(body) {
  const errors = {}
  if (!isPlainObject(body)) return { errors: { form: 'Request body must be a JSON object.' } }
  if (hasUnexpectedFields(body, allowedLoginFields)) {
    return { errors: { form: 'Request contains unsupported fields.' } }
  }

  const email = typeof body.email === 'string' ? body.email.trim() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (email.length > 254 || !emailPattern.test(email)) errors.email = 'Enter a valid email address.'
  const passwordLength = characterCount(password)
  if (passwordLength < 12 || passwordLength > 128) errors.password = 'Password must contain 12–128 characters.'

  return { errors, values: { email: email.toLowerCase(), password } }
}

function sendSession(response, token, config) {
  response.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions(config))
}

function requireAuthConfiguration(response) {
  try {
    return getAuthConfig()
  } catch {
    response.status(503).json({
      error: { code: 'AUTH_UNAVAILABLE', message: 'Authentication is not configured.' },
    })
    return null
  }
}

function handleServiceError(error, response) {
  if (error?.code === 'ACCOUNT_CONFLICT' || error?.code === 'ER_DUP_ENTRY') {
    response.status(409).json({
      error: { code: 'ACCOUNT_CONFLICT', message: 'An account with that username or email already exists.' },
    })
    return
  }

  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error' },
  })
}

export function createAuthController(authService) {
  return {
    currentUser(request, response) {
      response.status(200).json({ user: request.user })
    },

    register: async (request, response) => {
      const { errors, values } = validateRegistration(request.body)
      if (Object.keys(errors).length) {
        validationError(response, errors)
        return
      }

      const authConfig = requireAuthConfiguration(response)
      if (!authConfig) return

      try {
        const result = await authService.registerAccount(values)
        sendSession(response, result.token, authConfig)
        response.status(201).json({ user: result.user })
      } catch (error) {
        handleServiceError(error, response)
      }
    },

    login: async (request, response) => {
      const { errors, values } = validateLogin(request.body)
      if (Object.keys(errors).length) {
        validationError(response, errors)
        return
      }

      const authConfig = requireAuthConfiguration(response)
      if (!authConfig) return

      try {
        const result = await authService.loginAccount(values)
        if (!result) {
          response.status(401).json({
            error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
          })
          return
        }

        sendSession(response, result.token, authConfig)
        response.status(200).json({ user: result.user })
      } catch (error) {
        handleServiceError(error, response)
      }
    },

    logout: (request, response) => {
      response.clearCookie(SESSION_COOKIE_NAME, getClearCookieOptions())
      response.status(200).json({ status: 'ok' })
    },
  }
}
