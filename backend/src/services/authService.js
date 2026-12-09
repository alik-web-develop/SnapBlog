import { randomBytes, randomUUID } from 'node:crypto'
import * as defaultUsers from './userService.js'
import { hashPassword, verifyPassword } from './passwordService.js'
import { signAccessToken } from './tokenService.js'

export class AccountConflictError extends Error {
  constructor() {
    super('Account already exists')
    this.name = 'AccountConflictError'
    this.code = 'ACCOUNT_CONFLICT'
  }
}

function toSafeUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    bio: user.bio ?? null,
    createdAt: user.createdAt,
  }
}

export function createAuthService({
  users = defaultUsers,
  hash = hashPassword,
  verify = verifyPassword,
  signToken = signAccessToken,
} = {}) {
  let dummyHashPromise

  const getDummyHash = () => {
    if (!dummyHashPromise) {
      dummyHashPromise = hash(randomBytes(32).toString('base64url'))
    }
    return dummyHashPromise
  }

  return {
    async registerAccount({ username, email, password, displayName }) {
      const normalizedUsername = username.trim().toLowerCase()
      const normalizedEmail = email.trim().toLowerCase()

      if (await users.findAccountConflict(normalizedUsername, normalizedEmail)) {
        throw new AccountConflictError()
      }

      const passwordHash = await hash(password)
      let user

      try {
        user = await users.createUser({
          id: randomUUID(),
          username: normalizedUsername,
          displayName: (displayName || normalizedUsername).trim(),
          email: normalizedEmail,
          passwordHash,
        })
      } catch (error) {
        if (error?.code === 'ER_DUP_ENTRY') throw new AccountConflictError()
        throw error
      }

      return {
        user: toSafeUser(user),
        token: signToken(user.id),
      }
    },

    async loginAccount({ email, password }) {
      const normalizedEmail = email.trim().toLowerCase()
      const user = await users.findUserByEmail(normalizedEmail)

      if (!user) {
        await verify(password, await getDummyHash())
        return null
      }

      const passwordMatches = await verify(password, user.passwordHash)
      if (!passwordMatches) return null

      return {
        user: toSafeUser(user),
        token: signToken(user.id),
      }
    },
  }
}

const defaultAuthService = createAuthService()

export const registerAccount = defaultAuthService.registerAccount
export const loginAccount = defaultAuthService.loginAccount
