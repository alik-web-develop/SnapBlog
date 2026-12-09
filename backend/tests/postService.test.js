import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPostService } from '../src/services/postService.js'

const userId = '12345678-1234-4234-8234-123456789abc'

function createFakeDatabase() {
  const statements = []
  let insertedPost

  return {
    statements,
    getInsertedPost() { return insertedPost },
    async execute(sql, values = []) {
      statements.push({ sql, values })

      if (sql.includes('COUNT(*) AS total')) return [[{ total: 0 }], []]
      if (sql.includes('INSERT INTO posts')) {
        const [id, owner, title, excerpt, content, category, imageKey, readingTimeMinutes, status] = values
        insertedPost = {
          id,
          userId: owner,
          title,
          excerpt,
          content,
          category,
          imageKey,
          readingTimeMinutes,
          featured: 0,
          status,
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          authorId: owner,
          authorUsername: 'writer',
          authorDisplayName: 'Test Writer',
        }
        return [{ affectedRows: 1 }, []]
      }
      if (sql.includes('UPDATE posts')) {
        const [title, excerpt, content, category, imageKey, readingTimeMinutes, status, id] = values
        insertedPost = {
          ...insertedPost,
          title,
          excerpt,
          content,
          category,
          imageKey,
          readingTimeMinutes,
          status,
        }
        assert.equal(id, insertedPost.id)
        assert.equal(values[8], userId)
        return [{ affectedRows: 1 }, []]
      }
      if (sql.includes('WHERE p.id = ? LIMIT 1')) {
        return [[insertedPost].filter(Boolean), []]
      }
      if (sql.includes('FROM posts p')) return [[], []]

      throw new Error('Unexpected SQL statement in test: ' + sql)
    },
  }
}

test('post service creates UUID posts, calculates reading time and parameterizes all values', async () => {
  const fakeDatabase = createFakeDatabase()
  const service = createPostService({ databaseProvider: () => fakeDatabase })
  const title = "A title'); DELETE FROM posts; --"
  const content = Array.from({ length: 205 }, (_, index) => `word${index}`).join(' ')

  const post = await service.createPost({
    userId,
    title,
    excerpt: 'A test excerpt',
    content,
    category: 'Technology',
    imageKey: null,
    status: 'draft',
  })

  const insert = fakeDatabase.statements.find((statement) => statement.sql.includes('INSERT INTO posts'))
  assert.match(post.id, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i)
  assert.equal(post.readingTime, '2 min read')
  assert.equal(post.author.id, userId)
  assert.equal(insert.values[1], userId)
  assert.equal(insert.values[2], title)
  assert.equal(insert.values[7], 2)
  assert.equal(insert.values.includes(title), true)
  assert.equal(insert.sql.includes(title), false)
  assert.match(insert.sql, /VALUES \(\?, \?, \?, \?, \?, \?, \?, \?, FALSE, \?\)/)

  const updatedContent = 'A shorter replacement story.'
  const updatedPost = await service.updateOwnedPost({
    id: post.id,
    userId,
    currentPost: fakeDatabase.getInsertedPost(),
    values: { content: updatedContent },
  })
  const update = fakeDatabase.statements.find((statement) => statement.sql.includes('UPDATE posts'))
  assert.equal(updatedPost.readingTime, '1 min read')
  assert.match(update.sql, /WHERE id = \? AND user_id = \?/)
  assert.equal(update.values[8], userId)
})

test('post list keeps search input in bound parameters rather than SQL text', async () => {
  const fakeDatabase = createFakeDatabase()
  const service = createPostService({ databaseProvider: () => fakeDatabase })
  const search = "%' OR 1=1 --"

  await service.listPublishedPosts({ page: 2, limit: 10, category: 'Design', search })

  const queries = fakeDatabase.statements
  assert.equal(queries.length, 2)
  for (const query of queries) {
    assert.equal(query.sql.includes(search), false)
    assert.ok(query.values.includes(`%${search}%`))
  }
  assert.ok(queries[1].values.includes(10))
  assert.ok(queries[1].values.includes(10))
})
