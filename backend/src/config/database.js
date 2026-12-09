import fs from 'node:fs'
import mysql from 'mysql2/promise'

let pool

function requiredString(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${name} must be configured before using the database`)
  }
  return value.trim()
}

function parseInteger(value, name, minimum, maximum = Number.MAX_SAFE_INTEGER) {
  const number = Number(value)
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${name} must be a valid integer`)
  }
  return number
}

function parseBoolean(value, name) {
  if (value === 'true') return true
  if (value === 'false') return false
  throw new Error(`${name} must be true or false`)
}

export function getDatabaseConfig(source = process.env) {
  const host = requiredString(source.DB_HOST || '127.0.0.1', 'DB_HOST')
  const port = parseInteger(source.DB_PORT || '3306', 'DB_PORT', 1, 65535)
  const database = requiredString(source.DB_NAME || 'snapblog', 'DB_NAME')
  const user = requiredString(source.DB_USER || 'snapblog_app', 'DB_USER')
  const password = requiredString(source.DB_PASSWORD, 'DB_PASSWORD')
  const connectionLimit = parseInteger(
    source.DB_CONNECTION_LIMIT || '5',
    'DB_CONNECTION_LIMIT',
    1,
    100,
  )
  const sslEnabled = parseBoolean(source.DB_SSL || 'false', 'DB_SSL')

  let ssl
  if (sslEnabled) {
    const caPath = requiredString(source.DB_SSL_CA_PATH, 'DB_SSL_CA_PATH')
    let ca

    try {
      ca = fs.readFileSync(caPath, 'utf8')
    } catch {
      throw new Error('DB_SSL_CA_PATH must point to a readable CA certificate')
    }

    if (!ca.includes('-----BEGIN CERTIFICATE-----')) {
      throw new Error('DB_SSL_CA_PATH must point to a valid CA certificate')
    }

    ssl = { ca, rejectUnauthorized: true }
  }

  return {
    host,
    port,
    database,
    user,
    password,
    connectionLimit,
    connectTimeout: 10000,
    waitForConnections: true,
    queueLimit: 0,
    ...(ssl ? { ssl } : {}),
  }
}

export function getDatabasePool() {
  if (!pool) {
    pool = mysql.createPool(getDatabaseConfig())
  }
  return pool
}

export async function checkDatabaseConnection() {
  const connectionPool = getDatabasePool()
  await connectionPool.query('SELECT 1')
}

export async function closeDatabasePool() {
  if (!pool) return

  const existingPool = pool
  pool = undefined
  await existingPool.end()
}
