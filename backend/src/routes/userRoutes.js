import { Router } from 'express'
import { createUserController } from '../controllers/userController.js'
import { createCsrfProtection } from '../middleware/csrfProtection.js'
import { createRequireAuth } from '../middleware/requireAuth.js'
import { env } from '../config/env.js'
import { findUserById, updateUserProfile } from '../services/userService.js'
import { verifyAccessToken } from '../services/tokenService.js'

export function createUserRoutes({
  userService = { findUserById, updateUserProfile },
  verifyToken = verifyAccessToken,
} = {}) {
  const router = Router()
  const controller = createUserController(userService)

  router.use((request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  })
  router.use(createRequireAuth({
    verifyToken,
    getUserById: userService.findUserById,
  }))
  router.get('/me', controller.currentUser)
  router.patch('/me', createCsrfProtection(env.frontendOrigin), controller.updateProfile)

  return router
}
