import { randomBytes, randomUUID } from 'node:crypto'
import { hashPassword } from './passwordService.js'

export const demoSeedAuthor = {
  username: 'snapblog_demo_author',
  displayName: 'SnapBlog Demo Author',
  email: 'demo.author@example.com',
}

export async function createDemoSeedAuthor(connection, { hash = hashPassword } = {}) {
  const [existingUsers] = await connection.execute(
    'SELECT id, username, email FROM users WHERE username = ? OR email = ? LIMIT 2',
    [demoSeedAuthor.username, demoSeedAuthor.email],
  )

  if (existingUsers.length > 0) {
    throw new Error('Demo seed identity conflicts with an existing user; no posts were seeded.')
  }

  const userId = randomUUID()
  const generatedPassword = randomBytes(48).toString('base64url')
  const passwordHash = await hash(generatedPassword)

  await connection.execute(
    'INSERT INTO users (id, username, display_name, email, password_hash) VALUES (?, ?, ?, ?, ?)',
    [userId, demoSeedAuthor.username, demoSeedAuthor.displayName, demoSeedAuthor.email, passwordHash],
  )

  return userId
}
