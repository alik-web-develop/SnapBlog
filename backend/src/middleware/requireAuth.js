import { SESSION_COOKIE_NAME } from '../config/auth.js'
import { verifyAccessToken } from '../services/tokenService.js'
import { findUserById } from '../services/userService.js'

export function createRequireAuth({
  verifyToken = verifyAccessToken,
  getUserById = findUserById,
} = {}) {
  return async function requireAuth(request, response, next) {
    const token = request.cookies?.[SESSION_COOKIE_NAME]
    if (!token) {
      response.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } })
      return
    }

    let userId
    try {
      ({ userId } = verifyToken(token))
    } catch {
      response.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } })
      return
    }

    let user
    try {
      user = await getUserById(userId)
    } catch (error) {
      next(error)
      return
    }

    if (!user) {
      response.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } })
      return
    }

    request.user = user
    next()
  }
}

export function createOptionalAuth({
  verifyToken = verifyAccessToken,
  getUserById = findUserById,
} = {}) {
  return async function optionalAuth(request, response, next) {
    const token = request.cookies?.[SESSION_COOKIE_NAME]
    if (!token) {
      next()
      return
    }

    let userId
    try {
      ({ userId } = verifyToken(token))
    } catch {
      next()
      return
    }

    try {
      request.user = await getUserById(userId) || undefined
      next()
    } catch (error) {
      next(error)
    }
  }
}
