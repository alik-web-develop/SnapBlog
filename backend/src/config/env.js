import 'dotenv/config'

function validatePort(value) {
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535')
  }
  return port
}

function validateHost(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('HOST must be a non-empty string')
  }
  return value.trim()
}

function validateFrontendOrigin(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('FRONTEND_URL must be a valid origin')
  }

  try {
    const url = new URL(value)
    if (url.pathname !== '/' || url.search || url.hash) {
      throw new Error('Invalid origin')
    }
    return url.origin
  } catch {
    throw new Error('FRONTEND_URL must be a valid origin')
  }
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: validatePort(process.env.PORT || 5000),
  host: validateHost(process.env.HOST || '127.0.0.1'),
  frontendOrigin: validateFrontendOrigin(process.env.FRONTEND_URL || 'http://localhost:5173'),
}
