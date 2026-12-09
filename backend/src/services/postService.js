import { randomUUID } from 'node:crypto'
import { getDatabasePool } from '../config/database.js'

const selectColumns = `
  p.id,
  p.user_id AS userId,
  p.title,
  p.excerpt,
  p.content,
  p.category,
  p.image_key AS imageKey,
  p.reading_time AS readingTimeMinutes,
  p.featured,
  p.status,
  p.created_at AS createdAt,
  p.updated_at AS updatedAt,
  u.id AS authorId,
  u.username AS authorUsername,
  u.display_name AS authorDisplayName
`

const listColumns = `
  p.id,
  p.user_id AS userId,
  p.title,
  p.excerpt,
  p.category,
  p.image_key AS imageKey,
  p.reading_time AS readingTimeMinutes,
  p.featured,
  p.status,
  p.created_at AS createdAt,
  p.updated_at AS updatedAt,
  u.id AS authorId,
  u.username AS authorUsername,
  u.display_name AS authorDisplayName
`

function mapPost(row, includeContent = true) {
  if (!row) return null

  const post = {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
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

  if (includeContent) post.content = row.content
  return post
}

function readingTimeMinutes(content) {
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(wordCount / 200))
}

export function createPostService({ databaseProvider = getDatabasePool } = {}) {
  const execute = async (sql, values = []) => databaseProvider().execute(sql, values)

  const service = {
    async listPublishedPosts({ page, limit, category, search }) {
      const filters = ["p.status = 'published'"]
      const values = []

      if (category) {
        filters.push('p.category = ?')
        values.push(category)
      }
      if (search) {
        filters.push('(p.title LIKE ? OR p.excerpt LIKE ?)')
        const searchPattern = `%${search}%`
        values.push(searchPattern, searchPattern)
      }

      const whereClause = filters.join(' AND ')
      const [countRows] = await execute(
        `SELECT COUNT(*) AS total FROM posts p WHERE ${whereClause}`,
        values,
      )
      const total = Number(countRows[0].total)
      const offset = (page - 1) * limit
      const [rows] = await execute(
        `SELECT ${listColumns}
         FROM posts p
         INNER JOIN users u ON u.id = p.user_id
         WHERE ${whereClause}
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT ? OFFSET ?`,
        [...values, limit, offset],
      )

      return {
        posts: rows.map((row) => mapPost(row, false)),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      }
    },

    async listFeaturedPosts() {
      const [rows] = await execute(
        `SELECT ${listColumns}
         FROM posts p
         INNER JOIN users u ON u.id = p.user_id
         WHERE p.status = 'published' AND p.featured = TRUE
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT 5`,
      )
      return rows.map((row) => mapPost(row, false))
    },

    async listOwnPosts({ userId, page, limit, status }) {
      const filters = ['p.user_id = ?']
      const values = [userId]

      if (status) {
        filters.push('p.status = ?')
        values.push(status)
      }

      const whereClause = filters.join(' AND ')
      const [countRows] = await execute(
        `SELECT COUNT(*) AS total FROM posts p WHERE ${whereClause}`,
        values,
      )
      const total = Number(countRows[0].total)
      const [rows] = await execute(
        `SELECT ${listColumns}
         FROM posts p
         INNER JOIN users u ON u.id = p.user_id
         WHERE ${whereClause}
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT ? OFFSET ?`,
        [...values, limit, (page - 1) * limit],
      )

      return {
        posts: rows.map((row) => mapPost(row, false)),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      }
    },

    async findPostById(id) {
      const [rows] = await execute(
        `SELECT ${selectColumns}
         FROM posts p
         INNER JOIN users u ON u.id = p.user_id
         WHERE p.id = ? LIMIT 1`,
        [id],
      )
      return rows[0] || null
    },

    async createPost({ userId, title, excerpt, content, category, imageKey, status }) {
      const id = randomUUID()
      const minutes = readingTimeMinutes(content)

      await execute(
        `INSERT INTO posts
          (id, user_id, title, excerpt, content, category, image_key, reading_time, featured, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, FALSE, ?)`,
        [id, userId, title, excerpt, content, category, imageKey, minutes, status],
      )

      const post = await service.findPostById(id)
      return mapPost(post)
    },

    async updateOwnedPost({ id, userId, currentPost, values }) {
      const updated = {
        title: values.title ?? currentPost.title,
        excerpt: values.excerpt ?? currentPost.excerpt,
        content: values.content ?? currentPost.content,
        category: values.category ?? currentPost.category,
        imageKey: values.imageKey === undefined ? currentPost.imageKey : values.imageKey,
        status: values.status ?? currentPost.status,
      }
      const minutes = readingTimeMinutes(updated.content)

      const [result] = await execute(
        `UPDATE posts
         SET title = ?, excerpt = ?, content = ?, category = ?, image_key = ?, reading_time = ?, status = ?
         WHERE id = ? AND user_id = ?`,
        [
          updated.title,
          updated.excerpt,
          updated.content,
          updated.category,
          updated.imageKey,
          minutes,
          updated.status,
          id,
          userId,
        ],
      )

      if (result.affectedRows === 0) {
        const stillOwned = await service.findPostById(id)
        if (!stillOwned || stillOwned.userId !== userId) return null
      }

      const post = await service.findPostById(id)
      if (!post || post.userId !== userId) return null
      return mapPost(post)
    },

    async deleteOwnedPost(id, userId) {
      const [result] = await execute(
        'DELETE FROM posts WHERE id = ? AND user_id = ?',
        [id, userId],
      )
      return result.affectedRows === 1
    },
  }

  return service
}

const defaultPostService = createPostService()

export const listPublishedPosts = defaultPostService.listPublishedPosts
export const listFeaturedPosts = defaultPostService.listFeaturedPosts
export const listOwnPosts = defaultPostService.listOwnPosts
export const findPostById = defaultPostService.findPostById
export const createPost = defaultPostService.createPost
export const updateOwnedPost = defaultPostService.updateOwnedPost
export const deleteOwnedPost = defaultPostService.deleteOwnedPost
export { readingTimeMinutes }
