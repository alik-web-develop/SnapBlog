import { randomBytes, scrypt as callbackScrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(callbackScrypt)
const SCRYPT_N = 131072
const SCRYPT_R = 8
const SCRYPT_P = 1
const KEY_LENGTH = 64
const SALT_LENGTH = 16
const MAX_MEMORY = 256 * 1024 * 1024

export async function hashPassword(password) {
  if (typeof password !== 'string') throw new TypeError('Password must be a string')

  const salt = randomBytes(SALT_LENGTH)
  const derivedKey = await scrypt(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: MAX_MEMORY,
  })

  return `$scrypt$v=1$N=${SCRYPT_N},r=${SCRYPT_R},p=${SCRYPT_P}$${salt.toString('base64url')}$${derivedKey.toString('base64url')}`
}

export async function verifyPassword(password, encodedHash) {
  if (typeof password !== 'string' || typeof encodedHash !== 'string') return false

  const match = /^\$scrypt\$v=1\$N=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/.exec(encodedHash)
  if (!match) return false

  const [, nText, rText, pText, saltText, hashText] = match
  const n = Number(nText)
  const r = Number(rText)
  const p = Number(pText)
  const salt = Buffer.from(saltText, 'base64url')
  const expected = Buffer.from(hashText, 'base64url')

  if (n !== SCRYPT_N || r !== SCRYPT_R || p !== SCRYPT_P) return false
  if (salt.length !== SALT_LENGTH || expected.length !== KEY_LENGTH) return false

  const actual = await scrypt(password, salt, KEY_LENGTH, {
    N: n,
    r,
    p,
    maxmem: MAX_MEMORY,
  })

  const matches = timingSafeEqual(actual, expected)
  actual.fill(0)
  expected.fill(0)
  return matches
}
