import jwt from 'jsonwebtoken'
import { getAuthConfig } from '../config/auth.js'

export function signAccessToken(userId) {
  const config = getAuthConfig()

  return jwt.sign({}, config.secret, {
    algorithm: 'HS256',
    subject: userId,
    issuer: config.issuer,
    audience: config.audience,
    expiresIn: config.expiresIn,
  })
}

export function verifyAccessToken(token) {
  const config = getAuthConfig()
  const payload = jwt.verify(token, config.secret, {
    algorithms: ['HS256'],
    issuer: config.issuer,
    audience: config.audience,
  })

  if (
    !payload
    || typeof payload !== 'object'
    || typeof payload.sub !== 'string'
    || !Number.isInteger(payload.exp)
    || payload.exp <= Math.floor(Date.now() / 1000)
  ) {
    throw new Error('Invalid authentication token')
  }

  return { userId: payload.sub }
}
