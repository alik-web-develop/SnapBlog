import { rateLimit } from 'express-rate-limit'

function createAuthRateLimit(message) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: { code: 'RATE_LIMITED', message },
    },
  })
}

export const loginRateLimit = createAuthRateLimit('Too many sign-in attempts. Try again later.')
export const registrationRateLimit = createAuthRateLimit('Too many registration attempts. Try again later.')
