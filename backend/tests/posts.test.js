import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'

process.env.NODE_ENV = 'test'
process.env.PORT = '5000'
process.env.HOST = '127.0.0.1'
process.env.FRONTEND_URL = 'http://localhost:5173'

const ownerId = '11111111-1111-4111-8111-111111111111'
const otherId = '22222222-2222-4222-8222-222222222222'
const ownerPostId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const draftPostId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const otherDraftId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const otherPublishedId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const validContent = 'This is a complete fictional article with enough meaningful text to satisfy the publication requirements.'

const userRecords = new Map([
  [ownerId, { id: ownerId, username: 'owner', displayName: 'Owner Writer', email: 'owner@example.com' }],
  [otherId, { id: otherId, username: 'other', displayName: 'Other Writer', email: 'other@example.com' }],
])

const postRecords = new Map([
  [ownerPostId, {
    id: ownerPostId,
    userId: ownerId,
    title: 'Owner published story',
    excerpt: 'A complete excerpt for the owner article.',
    content: validContent,
    category: 'Technology',
    imageKey: null,
    readingTime: '1 min read',
    featured: true,
    status: 'published',
    createdAt: '2026-01-03T00:00:00.000Z',
    updatedAt: '2026-01-03T00:00:00.000Z',
    author: { id: ownerId, username: 'owner', displayName: 'Owner Writer' },
  }],
  [draftPostId, {
    id: draftPostId,
    userId: ownerId,
    title: '',
    excerpt: '',
    content: '',
    category: 'Design',
    imageKey: null,
    readingTime: '1 min read',
    featured: false,
    status: 'draft',
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    author: { id: ownerId, username: 'owner', displayName: 'Owner Writer' },
  }],
  [otherDraftId, {
    id: otherDraftId,
    userId: otherId,
    title: 'Private draft',
    excerpt: '',
    content: '',
    category: 'Culture',
    imageKey: null,
    readingTime: '1 min read',
    featured: false,
    status: 'draft',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    author: { id: otherId, username: 'other', displayName: 'Other Writer' },
  }],
  [otherPublishedId, {
    id: otherPublishedId,
    userId: otherId,
    title: 'Other public story',
    excerpt: 'A public excerpt for search testing.',
    content: validContent,
    category: 'Design',
    imageKey: null,
    readingTime: '1 min read',
    featured: false,
    status: 'published',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    author: { id: otherId, username: 'other', displayName: 'Other Writer' },
  }],
])

function pageResult(posts, page, limit) {
  const offset = (page - 1) * limit
  return {
    posts: posts.slice(offset, offset + limit).map(({ content, userId, ...post }) => post),
    pagination: { page, limit, total: posts.length, totalPages: Math.ceil(posts.length / limit) },
  }
}

const postService = {
  async listPublishedPosts({ page, limit, category, search }) {
    const matching = [...postRecords.values()]
      .filter((post) => post.status === 'published')
      .filter((post) => !category || post.category === category)
      .filter((post) => !search || `${post.title} ${post.excerpt}`.toLowerCase().includes(search.toLowerCase()))
      .sort((first, second) => second.createdAt.localeCompare(first.createdAt) || second.id.localeCompare(first.id))
    return pageResult(matching, page, limit)
  },
  async listFeaturedPosts() {
    return [...postRecords.values()]
      .filter((post) => post.status === 'published' && post.featured)
      .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
      .slice(0, 5)
      .map(({ content, userId, ...post }) => post)
  },
  async listOwnPosts({ userId, page, limit, status }) {
    const matching = [...postRecords.values()]
      .filter((post) => post.userId === userId)
      .filter((post) => !status || post.status === status)
      .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
    return pageResult(matching, page, limit)
  },
  async findPostById(id) {
    return postRecords.get(id) || null
  },
  async createPost(values) {
    const id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
    const user = userRecords.get(values.userId)
    const created = {
      id,
      ...values,
      readingTime: '1 min read',
      featured: false,
      createdAt: '2026-02-01T00:00:00.000Z',
      updatedAt: '2026-02-01T00:00:00.000Z',
      author: { id: user.id, username: user.username, displayName: user.displayName },
    }
    postRecords.set(id, created)
    const { userId, ...responsePost } = created
    return responsePost
  },
  async updateOwnedPost({ id, userId, currentPost, values }) {
    if (currentPost.userId !== userId) return null
    const updated = { ...currentPost, ...values, readingTime: '1 min read', updatedAt: '2026-02-02T00:00:00.000Z' }
    postRecords.set(id, updated)
    const { userId: postOwnerId, ...responsePost } = updated
    return responsePost
  },
  async deleteOwnedPost(id, userId) {
    const post = postRecords.get(id)
    if (!post || post.userId !== userId) return false
    postRecords.delete(id)
    return true
  },
}

const userService = {
  async findUserById(id) { return userRecords.get(id) || null },
}

function verifyToken(token) {
  if (token === 'owner-session') return { userId: ownerId }
  if (token === 'other-session') return { userId: otherId }
  throw new Error('Invalid test token')
}

const browserHeaders = {
  Origin: 'http://localhost:5173',
  'X-SnapBlog-Request': '1',
  'Content-Type': 'application/json',
}
let server
let baseUrl

async function jsonRequest(path, { method = 'GET', body, session } = {}) {
  const headers = { ...browserHeaders }
  if (session) headers.Cookie = `snapblog_session=${session}`

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

before(async () => {
  const { createApp } = await import('../src/services/app.js')
  const app = createApp({
    databaseCheck: async () => {},
    authService: { async loginAccount() {}, async registerAccount() {} },
    userService,
    postService,
    verifyToken,
  })

  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve)
    server.on('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (!server) return
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('public post listing returns published summaries with pagination', async () => {
  const response = await jsonRequest('/api/posts?page=1&limit=1')
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.posts.length, 1)
  assert.equal(body.posts[0].status, 'published')
  assert.equal(body.posts[0].content, undefined)
  assert.equal(body.posts[0].author.displayName, 'Owner Writer')
  assert.deepEqual(body.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 })
})

test('post listing supports category, search and pagination validation', async () => {
  const category = await jsonRequest('/api/posts?category=Design')
  const categoryBody = await category.json()
  assert.equal(categoryBody.posts.length, 1)
  assert.equal(categoryBody.posts[0].title, 'Other public story')

  const search = await jsonRequest('/api/posts?search=public%20excerpt')
  const searchBody = await search.json()
  assert.equal(searchBody.posts.length, 1)
  assert.equal(searchBody.posts[0].id, otherPublishedId)

  const invalid = await jsonRequest('/api/posts?page=0&limit=51')
  assert.equal(invalid.status, 400)
})

test('featured endpoint returns only published featured posts and is declared before the ID route', async () => {
  const response = await jsonRequest('/api/posts/featured')
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.posts.length, 1)
  assert.equal(body.posts[0].id, ownerPostId)
  assert.equal(body.posts[0].featured, true)
})

test('mine endpoint requires authentication and filters ownership and status', async () => {
  const unauthorized = await jsonRequest('/api/posts/mine')
  assert.equal(unauthorized.status, 401)

  const response = await jsonRequest('/api/posts/mine?status=draft', { session: 'owner-session' })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(body.posts.map((post) => post.id), [draftPostId])
  assert.equal(body.posts[0].content, undefined)
})

test('published details are public while drafts are visible only to their owner', async () => {
  const published = await jsonRequest(`/api/posts/${ownerPostId}`)
  assert.equal(published.status, 200)
  assert.equal((await published.json()).post.content, validContent)

  const privateDraft = await jsonRequest(`/api/posts/${otherDraftId}`)
  assert.equal(privateDraft.status, 404)

  const ownerDraft = await jsonRequest(`/api/posts/${draftPostId}`, { session: 'owner-session' })
  assert.equal(ownerDraft.status, 200)
  assert.equal(ownerDraft.headers.get('cache-control'), 'no-store')
  assert.equal((await ownerDraft.json()).post.status, 'draft')

  const otherOwner = await jsonRequest(`/api/posts/${draftPostId}`, { session: 'other-session' })
  assert.equal(otherOwner.status, 404)

  const invalidId = await jsonRequest('/api/posts/not-a-uuid')
  assert.equal(invalidId.status, 400)
})

test('post creation requires authentication and derives owner server-side', async () => {
  const draft = { category: 'Technology' }
  const unauthorized = await jsonRequest('/api/posts', { method: 'POST', body: draft })
  assert.equal(unauthorized.status, 401)

  const response = await jsonRequest('/api/posts', {
    method: 'POST',
    session: 'owner-session',
    body: {
      title: 'A published story',
      excerpt: 'A sufficiently long excerpt for this story.',
      content: validContent,
      category: 'Technology',
      status: 'published',
    },
  })
  const body = await response.json()

  assert.equal(response.status, 201)
  assert.equal(body.post.status, 'published')
  assert.equal(body.post.featured, false)
  assert.equal(body.post.author.id, ownerId)
  assert.equal(body.post.userId, undefined)
})

test('creation rejects client-supplied ownership and featured fields', async () => {
  for (const extraField of ['userId', 'authorId', 'featured']) {
    const response = await jsonRequest('/api/posts', {
      method: 'POST',
      session: 'owner-session',
      body: { category: 'Design', [extraField]: ownerId },
    })
    assert.equal(response.status, 400, `${extraField} should be rejected`)
  }
})

test('creation defaults to an incomplete draft when status is omitted', async () => {
  const response = await jsonRequest('/api/posts', {
    method: 'POST',
    session: 'owner-session',
    body: { category: 'Culture' },
  })
  const body = await response.json()

  assert.equal(response.status, 201)
  assert.equal(body.post.status, 'draft')
  assert.equal(body.post.title, '')
  assert.equal(body.post.category, 'Culture')
  assert.equal(body.post.author.id, ownerId)
})

test('draft publishing and unpublishing transitions validate complete content', async () => {
  const incompletePublish = await jsonRequest(`/api/posts/${draftPostId}`, {
    method: 'PATCH',
    session: 'owner-session',
    body: { status: 'published' },
  })
  assert.equal(incompletePublish.status, 400)

  const publish = await jsonRequest(`/api/posts/${draftPostId}`, {
    method: 'PATCH',
    session: 'owner-session',
    body: {
      title: 'A complete draft title',
      excerpt: 'A complete excerpt for publishing.',
      content: validContent,
      status: 'published',
    },
  })
  const publishedBody = await publish.json()
  assert.equal(publish.status, 200)
  assert.equal(publishedBody.post.status, 'published')
  assert.ok(publishedBody.post.readingTime)

  const unpublish = await jsonRequest(`/api/posts/${draftPostId}`, {
    method: 'PATCH',
    session: 'owner-session',
    body: { status: 'draft' },
  })
  assert.equal(unpublish.status, 200)
  assert.equal((await unpublish.json()).post.status, 'draft')
})

test('updates reject empty bodies, unsupported fields and non-owners', async () => {
  const empty = await jsonRequest(`/api/posts/${ownerPostId}`, {
    method: 'PATCH', session: 'owner-session', body: {},
  })
  assert.equal(empty.status, 400)

  const forbidden = await jsonRequest(`/api/posts/${ownerPostId}`, {
    method: 'PATCH', session: 'owner-session', body: { featured: true },
  })
  assert.equal(forbidden.status, 400)

  const unauthorized = await jsonRequest(`/api/posts/${ownerPostId}`, {
    method: 'PATCH', session: 'other-session', body: { title: 'Hijacked title' },
  })
  assert.equal(unauthorized.status, 404)
  assert.equal(postRecords.get(ownerPostId).title, 'Owner published story')
})

test('delete enforces ownership in its service call and returns HTTP 204', async () => {
  const unauthorized = await jsonRequest(`/api/posts/${ownerPostId}`, {
    method: 'DELETE', session: 'other-session',
  })
  assert.equal(unauthorized.status, 404)
  assert.equal(postRecords.has(ownerPostId), true)

  const createdId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
  const response = await jsonRequest(`/api/posts/${createdId}`, {
    method: 'DELETE', session: 'owner-session',
  })
  assert.equal(response.status, 204)
  assert.equal(await response.text(), '')
  assert.equal(postRecords.has(createdId), false)
})

test('unsafe post requests require the existing CSRF origin and header policy', async () => {
  const response = await fetch(`${baseUrl}/api/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: 'snapblog_session=owner-session' },
    body: JSON.stringify({ category: 'Technology' }),
  })
  assert.equal(response.status, 403)
})
