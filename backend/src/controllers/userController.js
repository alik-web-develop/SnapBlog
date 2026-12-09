function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

const usernamePattern = /^[A-Za-z0-9_-]{3,24}$/
const allowedFields = new Set(['username', 'displayName', 'bio'])

function sendValidationError(response, fields) {
  response.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Please correct the submitted profile fields.',
      fields,
    },
  })
}

export function createUserController(userService) {
  return {
    currentUser(request, response) {
      response.status(200).json({ user: request.user })
    },

    updateProfile: async (request, response) => {
      const body = request.body
      if (!isPlainObject(body)) {
        sendValidationError(response, { form: 'Request body must be a JSON object.' })
        return
      }

      const unexpectedFields = Object.keys(body).filter((field) => !allowedFields.has(field))
      if (unexpectedFields.length) {
        sendValidationError(response, { form: 'Request contains unsupported fields.' })
        return
      }

      if (Object.keys(body).length === 0) {
        sendValidationError(response, { form: 'Provide at least one profile field to update.' })
        return
      }

      const username = body.username === undefined
        ? request.user.username
        : typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
      const displayName = body.displayName === undefined
        ? request.user.displayName
        : typeof body.displayName === 'string' ? body.displayName.trim() : ''
      const bio = body.bio === undefined
        ? request.user.bio || ''
        : typeof body.bio === 'string' ? body.bio.trim() : null
      const errors = {}

      if (!usernamePattern.test(username)) errors.username = 'Use 3–24 letters, numbers, underscores or hyphens.'
      if (Array.from(displayName).length < 2 || Array.from(displayName).length > 50) {
        errors.displayName = 'Display name must contain 2–50 characters.'
      }
      if (bio === null || Array.from(bio).length > 200) errors.bio = 'Bio must contain 200 characters or fewer.'

      if (Object.keys(errors).length) {
        sendValidationError(response, errors)
        return
      }

      try {
        const user = await userService.updateUserProfile(request.user.id, {
          username,
          displayName,
          bio: bio || null,
        })
        response.status(200).json({ user })
      } catch (error) {
        if (error?.code === 'ER_DUP_ENTRY') {
          response.status(409).json({
            error: { code: 'USERNAME_CONFLICT', message: 'That username is already in use.' },
          })
          return
        }

        response.status(500).json({
          error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error' },
        })
      }
    },
  }
}
