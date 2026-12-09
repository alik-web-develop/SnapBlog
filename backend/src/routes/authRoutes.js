import { Router } from 'express'
import { createAuthController } from '../controllers/authController.js'
import { loginRateLimit, registrationRateLimit } from '../middleware/authRateLimit.js'
import { createCsrfProtection } from '../middleware/csrfProtection.js'
import { createRequireAuth } from '../middleware/requireAuth.js'
import { env } from '../config/env.js'
import { loginAccount, registerAccount } from '../services/authService.js'
import { findUserById } from '../services/userService.js'
import { verifyAccessToken } from '../services/tokenService.js'

export function createAuthRoutes({
  authService = { loginAccount, registerAccount },
  userService = { findUserById },
  verifyToken = verifyAccessToken,
} = {}) {
  const router = Router()
  const controller = createAuthController(authService)
  const csrfProtection = createCsrfProtection(env.frontendOrigin)

  router.use((request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  })
  router.use(csrfProtection)
  router.post('/register', registrationRateLimit, controller.register)
  router.post('/login', loginRateLimit, controller.login)
  router.post('/logout', controller.logout)

  router.get('/me', createRequireAuth({
    verifyToken,
    getUserById: userService.findUserById,
  }), controller.currentUser)

  return router
}
