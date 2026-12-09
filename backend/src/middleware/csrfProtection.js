export function createCsrfProtection(frontendOrigin) {
  return function csrfProtection(request, response, next) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      next()
      return
    }

    const origin = request.get('origin')
    if (origin !== frontendOrigin) {
      response.status(403).json({
        error: { code: 'CSRF_REJECTED', message: 'Request origin is not allowed' },
      })
      return
    }

    const contentType = request.get('content-type') || ''
    if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
      response.status(415).json({
        error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Content-Type must be application/json' },
      })
      return
    }

    if (request.get('x-snapblog-request') !== '1') {
      response.status(403).json({
        error: { code: 'CSRF_REJECTED', message: 'Required request header is missing' },
      })
      return
    }

    next()
  }
}
