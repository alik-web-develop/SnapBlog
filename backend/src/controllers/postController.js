const categories = new Set(['Technology', 'Design', 'Lifestyle', 'Culture', 'Productivity'])
const statuses = new Set(['draft', 'published'])
const createFields = new Set(['title', 'excerpt', 'content', 'category', 'imageKey', 'status'])
const updateFields = createFields
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function lengthOf(value) {
  return Array.from(value).length
}

function sendValidationError(response, fields) {
  response.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Please correct the submitted post fields.',
      fields,
    },
  })
}

function validatePagination(query) {
  const errors = {}
  const pageValue = query.page === undefined ? '1' : query.page
  const limitValue = query.limit === undefined ? '12' : query.limit

  const page = typeof pageValue === 'string' && /^[1-9]\d*$/.test(pageValue)
    ? Number(pageValue)
    : NaN
  const limit = typeof limitValue === 'string' && /^[1-9]\d*$/.test(limitValue)
    ? Number(limitValue)
    : NaN

  if (!Number.isSafeInteger(page)) errors.page = 'Page must be a positive integer.'
  if (!Number.isSafeInteger(limit) || limit > 50) errors.limit = 'Limit must be an integer from 1 to 50.'

  const category = query.category
  if (category !== undefined && (typeof category !== 'string' || !categories.has(category))) {
    errors.category = 'Choose a supported category.'
  }

  const search = query.search === undefined ? '' : query.search
  if (typeof search !== 'string' || lengthOf(search) > 120) {
    errors.search = 'Search must be 120 characters or fewer.'
  }

  return {
    errors,
    values: {
      page,
      limit,
      category,
      search: typeof search === 'string' ? search.trim() : '',
    },
  }
}

function validateMineQuery(query) {
  const result = validatePagination(query)
  const errors = { ...result.errors }
  const status = query.status

  if (status !== undefined && (typeof status !== 'string' || !statuses.has(status))) {
    errors.status = 'Status must be draft or published.'
  }

  return { errors, values: { ...result.values, status } }
}

function validatePostFields(body, { creating = false, resultingStatus = 'draft' } = {}) {
  const errors = {}
  if (!isPlainObject(body)) return { errors: { form: 'Request body must be a JSON object.' } }

  const allowedFields = creating ? createFields : updateFields
  const unexpected = Object.keys(body).filter((field) => !allowedFields.has(field))
  if (unexpected.length) return { errors: { form: 'Request contains unsupported fields.' } }
  if (!creating && Object.keys(body).length === 0) {
    return { errors: { form: 'Provide at least one field to update.' } }
  }

  const fields = ['title', 'excerpt', 'content', 'category']
  const values = {}

  for (const field of fields) {
    if (!creating && body[field] === undefined) continue
    const value = creating && body[field] === undefined ? '' : body[field]
    if (typeof value !== 'string') {
      errors[field] = 'This field must be a string.'
      continue
    }
    values[field] = value.trim()
  }

  if (values.title !== undefined && lengthOf(values.title) > 120) {
    errors.title = 'Title must be 120 characters or fewer.'
  }
  if (values.excerpt !== undefined && lengthOf(values.excerpt) > 250) {
    errors.excerpt = 'Excerpt must be 250 characters or fewer.'
  }
  if (values.content !== undefined && Buffer.byteLength(values.content, 'utf8') > 90000) {
    errors.content = 'Content must be 90,000 bytes or fewer.'
  }
  if (values.category !== undefined && !categories.has(values.category)) {
    errors.category = 'Choose a supported category.'
  }
  if (creating && !categories.has(values.category)) {
    errors.category = 'Choose a supported category.'
  }

  if (body.imageKey !== undefined || creating) {
    const imageKey = body.imageKey === undefined ? null : body.imageKey
    if (imageKey !== null && (typeof imageKey !== 'string' || lengthOf(imageKey) > 512)) {
      errors.imageKey = 'Image key must be 512 characters or fewer.'
    } else {
      values.imageKey = typeof imageKey === 'string' ? imageKey.trim() || null : null
    }
  }

  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !statuses.has(body.status)) {
      errors.status = 'Status must be draft or published.'
    } else {
      values.status = body.status
    }
  } else if (creating) {
    values.status = 'draft'
  }

  if (resultingStatus === 'published') {
    const title = values.title
    const excerpt = values.excerpt
    const content = values.content
    if (title !== undefined && lengthOf(title) < 5) errors.title = 'Published titles must contain at least 5 characters.'
    if (excerpt !== undefined && lengthOf(excerpt) < 10) errors.excerpt = 'Published excerpts must contain at least 10 characters.'
    if (content !== undefined && lengthOf(content) < 50) errors.content = 'Published content must contain at least 50 characters.'
  }

  return { errors, values }
}

function validatePublishedPost(post, errors) {
  if (lengthOf(post.title) < 5) errors.title = 'Published titles must contain at least 5 characters.'
  if (lengthOf(post.excerpt) < 10) errors.excerpt = 'Published excerpts must contain at least 10 characters.'
  if (lengthOf(post.content) < 50) errors.content = 'Published content must contain at least 50 characters.'
  if (!categories.has(post.category)) errors.category = 'Choose a supported category.'
}

function toArticle(row) {
  return {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    content: row.content,
    category: row.category,
    imageKey: row.imageKey,
    readingTime: `${row.readingTimeMinutes} min read`,
    featured: Boolean(row.featured),
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    author: {
      id: row.authorId,
      username: row.authorUsername,
      displayName: row.authorDisplayName,
    },
  }
}

function isValidPostId(id) {
  return uuidPattern.test(id)
}

function postNotFound(response) {
  response.status(404).json({
    error: { code: 'POST_NOT_FOUND', message: 'Post not found' },
  })
}

export function createPostController(postService) {
  return {
    list: async (request, response, next) => {
      const { errors, values } = validatePagination(request.query)
      if (Object.keys(errors).length) {
        sendValidationError(response, errors)
        return
      }

      try {
        response.status(200).json(await postService.listPublishedPosts(values))
      } catch (error) {
        next(error)
      }
    },

    featured: async (request, response, next) => {
      try {
        response.status(200).json({ posts: await postService.listFeaturedPosts() })
      } catch (error) {
        next(error)
      }
    },

    mine: async (request, response, next) => {
      response.set('Cache-Control', 'no-store')
      const { errors, values } = validateMineQuery(request.query)
      if (Object.keys(errors).length) {
        sendValidationError(response, errors)
        return
      }

      try {
        response.status(200).json(await postService.listOwnPosts({
          ...values,
          userId: request.user.id,
        }))
      } catch (error) {
        next(error)
      }
    },

    getById: async (request, response, next) => {
      if (!isValidPostId(request.params.id)) {
        sendValidationError(response, { id: 'Post ID must be a UUID.' })
        return
      }

      try {
        const post = await postService.findPostById(request.params.id)
        if (!post || (post.status === 'draft' && post.userId !== request.user?.id)) {
          postNotFound(response)
          return
        }

        if (post.status === 'draft') response.set('Cache-Control', 'no-store')
        response.status(200).json({ post: toArticle(post) })
      } catch (error) {
        next(error)
      }
    },

    create: async (request, response, next) => {
      const body = isPlainObject(request.body) ? request.body : null
      const status = body?.status === undefined ? 'draft' : body.status
      if (typeof status !== 'string' || !statuses.has(status)) {
        sendValidationError(response, { status: 'Status must be draft or published.' })
        return
      }

      const { errors, values } = validatePostFields(request.body, {
        creating: true,
        resultingStatus: status,
      })
      if (Object.keys(errors).length) {
        sendValidationError(response, errors)
        return
      }

      try {
        const post = await postService.createPost({
          ...values,
          userId: request.user.id,
        })
        response.status(201).json({ post })
      } catch (error) {
        next(error)
      }
    },

    update: async (request, response, next) => {
      if (!isValidPostId(request.params.id)) {
        sendValidationError(response, { id: 'Post ID must be a UUID.' })
        return
      }
      if (!isPlainObject(request.body)) {
        sendValidationError(response, { form: 'Request body must be a JSON object.' })
        return
      }

      try {
        const currentPost = await postService.findPostById(request.params.id)
        if (!currentPost || currentPost.userId !== request.user.id) {
          postNotFound(response)
          return
        }

        const resultingStatus = request.body.status ?? currentPost.status
        if (typeof resultingStatus !== 'string' || !statuses.has(resultingStatus)) {
          sendValidationError(response, { status: 'Status must be draft or published.' })
          return
        }

        const { errors, values } = validatePostFields(request.body, { resultingStatus })
        if (resultingStatus === 'published') {
          validatePublishedPost({ ...currentPost, ...values }, errors)
        }
        if (Object.keys(errors).length) {
          sendValidationError(response, errors)
          return
        }

        const post = await postService.updateOwnedPost({
          id: request.params.id,
          userId: request.user.id,
          currentPost,
          values,
        })
        if (!post) {
          postNotFound(response)
          return
        }

        response.status(200).json({ post })
      } catch (error) {
        next(error)
      }
    },

    remove: async (request, response, next) => {
      if (!isValidPostId(request.params.id)) {
        sendValidationError(response, { id: 'Post ID must be a UUID.' })
        return
      }

      try {
        const deleted = await postService.deleteOwnedPost(request.params.id, request.user.id)
        if (!deleted) {
          postNotFound(response)
          return
        }
        response.status(204).end()
      } catch (error) {
        next(error)
      }
    },
  }
}
