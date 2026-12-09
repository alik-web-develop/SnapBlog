import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'
import { env } from '../config/env.js'
import { createHealthRoutes } from '../routes/healthRoutes.js'
import { createAuthRoutes } from '../routes/authRoutes.js'
import { createUserRoutes } from '../routes/userRoutes.js'
import { createPostRoutes } from '../routes/postRoutes.js'
import * as defaultAuthService from './authService.js'
import * as defaultUserService from './userService.js'
import * as defaultPostService from './postService.js'
import { verifyAccessToken } from './tokenService.js'
import { checkDatabaseConnection } from '../config/database.js'
import { notFound } from '../middleware/notFound.js'
import { errorHandler } from '../middleware/errorHandler.js'

export function createApp({
  databaseCheck = checkDatabaseConnection,
  authService = defaultAuthService,
  userService = defaultUserService,
  postService = defaultPostService,
  verifyToken = verifyAccessToken,
} = {}) {
  const app = express()

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    origin(origin, callback) {
      const isAllowed = !origin || origin === env.frontendOrigin
      callback(null, isAllowed)
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-SnapBlog-Request'],
  }))
  app.use(['/api/auth', '/api/users'], (request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  })
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  if (env.nodeEnv !== 'test') {
    app.use(morgan('tiny'))
  }

  app.use('/api', createHealthRoutes(databaseCheck))
  app.use('/api/auth', createAuthRoutes({ authService, userService, verifyToken }))
  app.use('/api/users', createUserRoutes({ userService, verifyToken }))
  app.use('/api/posts', createPostRoutes({ postService, verifyToken, getUserById: userService.findUserById }))
  app.use(notFound)
  app.use(errorHandler)

  return app
}
