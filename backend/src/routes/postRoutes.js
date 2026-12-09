import { Router } from 'express'
import { createPostController } from '../controllers/postController.js'
import { createCsrfProtection } from '../middleware/csrfProtection.js'
import { createOptionalAuth, createRequireAuth } from '../middleware/requireAuth.js'
import { env } from '../config/env.js'
import * as defaultPostService from '../services/postService.js'
import { findUserById } from '../services/userService.js'
import { verifyAccessToken } from '../services/tokenService.js'

export function createPostRoutes({
  postService = defaultPostService,
  verifyToken = verifyAccessToken,
  getUserById = findUserById,
} = {}) {
  const router = Router()
  const controller = createPostController(postService)
  const requireAuth = createRequireAuth({ verifyToken, getUserById })
  const optionalAuth = createOptionalAuth({ verifyToken, getUserById })
  const csrfProtection = createCsrfProtection(env.frontendOrigin)

  router.get('/', controller.list)
  router.get('/featured', controller.featured)
  router.get('/mine', (request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  }, requireAuth, controller.mine)
  router.post('/', requireAuth, csrfProtection, controller.create)
  router.get('/:id', (request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  }, optionalAuth, controller.getById)
  router.patch('/:id', requireAuth, csrfProtection, controller.update)
  router.delete('/:id', requireAuth, csrfProtection, controller.remove)

  return router
}
