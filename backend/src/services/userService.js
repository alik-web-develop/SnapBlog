import { getDatabasePool } from '../config/database.js'

function mapUser(row) {
  if (!row) return null

  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    email: row.email,
    bio: row.bio,
    createdAt: row.createdAt,
  }
}

const userSelect = `
  SELECT id, username, display_name AS displayName, email, bio,
         created_at AS createdAt
  FROM users
`

export async function findUserById(id) {
  const [rows] = await getDatabasePool().execute(`${userSelect} WHERE id = ? LIMIT 1`, [id])
  return mapUser(rows[0])
}

export async function findUserByEmail(email) {
  const [rows] = await getDatabasePool().execute(
    `SELECT id, username, display_name AS displayName, email, bio,
            created_at AS createdAt, password_hash AS passwordHash
     FROM users WHERE email = ? LIMIT 1`,
    [email],
  )
  return rows[0] || null
}

export async function findAccountConflict(username, email) {
  const [rows] = await getDatabasePool().execute(
    'SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1',
    [username, email],
  )
  return rows.length > 0
}

export async function createUser(user) {
  await getDatabasePool().execute(
    `INSERT INTO users (id, username, display_name, email, password_hash)
     VALUES (?, ?, ?, ?, ?)`,
    [user.id, user.username, user.displayName, user.email, user.passwordHash],
  )
  return findUserById(user.id)
}

export async function updateUserProfile(id, profile) {
  await getDatabasePool().execute(
    `UPDATE users SET username = ?, display_name = ?, bio = ? WHERE id = ?`,
    [profile.username, profile.displayName, profile.bio, id],
  )
  return findUserById(id)
}
