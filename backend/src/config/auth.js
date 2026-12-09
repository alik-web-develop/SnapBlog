const JWT_ISSUER = 'snapblog-backend'
const JWT_AUDIENCE = 'snapblog-frontend'
const MAX_TOKEN_LIFETIME_SECONDS = 7 * 24 * 60 * 60

function parseLifetime(value) {
  const match = /^(\d+)(s|m|h|d)$/.exec(value)
  if (!match) throw new Error('JWT_EXPIRES_IN must be a duration such as 1h')

  const amount = Number(match[1])
  const multiplier = { s: 1, m: 60, h: 3600, d: 86400 }[match[2]]
  const seconds = amount * multiplier

  if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > MAX_TOKEN_LIFETIME_SECONDS) {
    throw new Error('JWT_EXPIRES_IN must be between 1 second and 7 days')
  }

  return seconds
}

export function getAuthConfig(source = process.env) {
  const secret = source.JWT_SECRET
  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes before authentication can be used')
  }

  const expiresIn = source.JWT_EXPIRES_IN || '1h'
  const expiresInSeconds = parseLifetime(expiresIn)

  return {
    secret,
    expiresIn,
    expiresInSeconds,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    secureCookie: source.NODE_ENV === 'production',
  }
}

export function getSessionCookieOptions(config) {
  return {
    httpOnly: true,
    secure: config.secureCookie,
    sameSite: 'lax',
    path: '/',
    maxAge: config.expiresInSeconds * 1000,
  }
}

export function getClearCookieOptions(source = process.env) {
  return {
    httpOnly: true,
    secure: source.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  }
}

export const SESSION_COOKIE_NAME = 'snapblog_session'
