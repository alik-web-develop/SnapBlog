import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

process.env.NODE_ENV = 'test'
process.env.PORT = '5000'
process.env.HOST = '127.0.0.1'
process.env.FRONTEND_URL = 'http://localhost:5173'
process.env.JWT_SECRET = randomBytes(32).toString('base64url')
process.env.JWT_EXPIRES_IN = '1h'

const users = new Map()
let server
let baseUrl
let appServices
let testUser
let sessionCookie
let jsonwebtoken
let authConfig
let cookieHelpers
let authServiceFactory
let tokenService
let passwordService

function safeUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    bio: user.bio ?? null,
    createdAt: user.createdAt,
  }
}

const userRepository = {
  async findAccountConflict(username, email) {
    return [...users.values()].some((user) => user.username === username || user.email === email)
  },
  async createUser(user) {
    if (await this.findAccountConflict(user.username, user.email)) {
      const error = new Error('Duplicate key')
      error.code = 'ER_DUP_ENTRY'
      throw error
    }

    const storedUser = { ...user, bio: null, createdAt: new Date() }
    users.set(storedUser.id, storedUser)
    return storedUser
  },
  async findUserByEmail(email) {
    return [...users.values()].find((user) => user.email === email) || null
  },
  async findUserById(id) {
    const user = users.get(id)
    return user ? safeUser(user) : null
  },
}

const userService = {
  findUserById: userRepository.findUserById,
  async updateUserProfile(id, profile) {
    const existing = users.get(id)
    if (!existing) return null

    const duplicate = [...users.values()].some((user) => user.id !== id && user.username === profile.username)
    if (duplicate) {
      const error = new Error('Duplicate username')
      error.code = 'ER_DUP_ENTRY'
      throw error
    }

    const updated = { ...existing, ...profile, updatedAt: new Date() }
    users.set(id, updated)
    return safeUser(updated)
  },
}

const authHeaders = {
  Origin: 'http://localhost:5173',
  'X-SnapBlog-Request': '1',
}

async function postJson(path, data, cookie = '') {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      ...authHeaders,
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(data),
  })
}

function cookieFrom(response) {
  return response.headers.get('set-cookie')?.split(';')[0]
}

before(async () => {
  const [appModule, authModule, tokenModule, passwordModule, jwtModule, authConfigModule] = await Promise.all([
    import('../src/services/app.js'),
    import('../src/services/authService.js'),
    import('../src/services/tokenService.js'),
    import('../src/services/passwordService.js'),
    import('jsonwebtoken'),
    import('../src/config/auth.js'),
  ])

  authServiceFactory = authModule.createAuthService
  tokenService = tokenModule
  passwordService = passwordModule
  jsonwebtoken = jwtModule.default
  authConfig = authConfigModule
  appServices = appModule

  const authService = authServiceFactory({
    users: userRepository,
    signToken: tokenService.signAccessToken,
  })
  const app = appServices.createApp({
    databaseCheck: async () => {},
    authService,
    userService,
    verifyToken: tokenService.verifyAccessToken,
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

test('registration validates input, normalizes identifiers and returns safe user data', async () => {
  const response = await postJson('/api/auth/register', {
    username: 'River_Writer',
    email: 'River.Writer@example.com',
    password: 'Example-Only-Password-42!',
    displayName: 'River Writer',
  })
  const body = await response.json()
  sessionCookie = cookieFrom(response)
  testUser = [...users.values()][0]

  assert.equal(response.status, 201)
  assert.equal(body.user.username, 'river_writer')
  assert.equal(body.user.email, 'river.writer@example.com')
  assert.equal(body.user.displayName, 'River Writer')
  assert.equal(body.user.passwordHash, undefined)
  assert.equal(body.token, undefined)
  assert.doesNotMatch(JSON.stringify(body), /Example-Only-Password|JWT_SECRET|scrypt/i)
  assert.match(testUser.passwordHash, /^\$scrypt\$v=1\$/)
  assert.ok(sessionCookie.startsWith('snapblog_session='))
})

test('registration rejects invalid fields and unexpected properties', async () => {
  const response = await postJson('/api/auth/register', {
    username: 'x',
    email: 'not-an-email',
    password: 'short',
    displayName: 'A',
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.ok(body.error.fields.username)
  assert.ok(body.error.fields.email)
  assert.ok(body.error.fields.password)
  assert.ok(body.error.fields.displayName)

  const unexpected = await postJson('/api/auth/register', {
    username: 'another_user',
    email: 'another@example.com',
    password: 'Example-Only-Password-42!',
    role: 'admin',
  })
  assert.equal(unexpected.status, 400)
})

test('duplicate username or email returns HTTP 409', async () => {
  const response = await postJson('/api/auth/register', {
    username: 'river_writer',
    email: 'different@example.com',
    password: 'Example-Only-Password-42!',
  })
  const body = await response.json()

  assert.equal(response.status, 409)
  assert.equal(body.error.code, 'ACCOUNT_CONFLICT')
  assert.equal(body.error.message, 'An account with that username or email already exists.')

  const duplicateEmail = await postJson('/api/auth/register', {
    username: 'different_writer',
    email: 'RIVER.WRITER@example.com',
    password: 'Example-Only-Password-42!',
  })
  assert.equal(duplicateEmail.status, 409)
})

test('password hashes verify correctly and reject mismatches', async () => {
  const encoded = await passwordService.hashPassword('Example-Only-Password-42!')

  assert.ok(await passwordService.verifyPassword('Example-Only-Password-42!', encoded))
  assert.equal(await passwordService.verifyPassword('Different-Password-42!', encoded), false)
  assert.equal(await passwordService.verifyPassword('password', 'invalid-hash'), false)
})

test('login performs dummy password verification when an account is not found', async () => {
  let verifiedHash
  const service = authServiceFactory({
    users: {
      async findUserByEmail() { return null },
    },
    hash: async () => 'dummy-encoded-hash',
    verify: async (password, encodedHash) => {
      assert.equal(password, 'Unknown-Account-Password-42!')
      verifiedHash = encodedHash
      return false
    },
  })

  const result = await service.loginAccount({
    email: 'unknown@example.com',
    password: 'Unknown-Account-Password-42!',
  })

  assert.equal(result, null)
  assert.equal(verifiedHash, 'dummy-encoded-hash')
})

test('login succeeds and issues an HttpOnly session cookie without returning a token', async () => {
  const response = await postJson('/api/auth/login', {
    email: 'RIVER.WRITER@example.com',
    password: 'Example-Only-Password-42!',
  })
  const body = await response.json()
  const setCookie = response.headers.get('set-cookie')

  assert.equal(response.status, 200)
  assert.equal(body.user.id, testUser.id)
  assert.equal(body.user.passwordHash, undefined)
  assert.equal(body.token, undefined)
  assert.doesNotMatch(JSON.stringify(body), /Example-Only-Password|JWT_SECRET|scrypt/i)
  assert.match(setCookie, /HttpOnly/i)
  assert.match(setCookie, /SameSite=Lax/i)
  assert.match(setCookie, /Path=\//i)
  assert.doesNotMatch(setCookie, /Secure/i)
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('incorrect password returns a generic HTTP 401 response', async () => {
  const response = await postJson('/api/auth/login', {
    email: 'river.writer@example.com',
    password: 'Incorrect-Password-42!',
  })
  const body = await response.json()

  assert.equal(response.status, 401)
  assert.deepEqual(body.error, {
    code: 'INVALID_CREDENTIALS',
    message: 'Email or password is incorrect.',
  })
})

test('missing authentication returns HTTP 401', async () => {
  const response = await fetch(`${baseUrl}/api/auth/me`)
  assert.equal(response.status, 401)
})

test('invalid and expired JWT cookies return HTTP 401', async () => {
  const invalid = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: 'snapblog_session=not-a-jwt' },
  })
  assert.equal(invalid.status, 401)

  const expiredToken = jsonwebtoken.sign({ sub: testUser.id }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    issuer: 'snapblog-backend',
    audience: 'snapblog-frontend',
    expiresIn: '-1s',
  })
  const expired = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `snapblog_session=${expiredToken}` },
  })
  assert.equal(expired.status, 401)

  const tokenWithoutExpiry = jsonwebtoken.sign({ sub: testUser.id }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    issuer: 'snapblog-backend',
    audience: 'snapblog-frontend',
  })
  const missingExpiry = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `snapblog_session=${tokenWithoutExpiry}` },
  })
  assert.equal(missingExpiry.status, 401)
})

test('authenticated current-user lookup returns owner email but no hash', async () => {
  const response = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: sessionCookie },
  })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.user.id, testUser.id)
  assert.equal(body.user.email, testUser.email)
  assert.ok(Object.hasOwn(body.user, 'createdAt'))
  assert.equal(body.user.passwordHash, undefined)
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('authenticated profile update persists allowed fields', async () => {
  const response = await fetch(`${baseUrl}/api/users/me`, {
    method: 'PATCH',
    headers: {
      ...authHeaders,
      'Content-Type': 'application/json',
      Cookie: sessionCookie,
    },
    body: JSON.stringify({ username: 'river_editor', displayName: 'River Editor', bio: 'A fictional profile.' }),
  })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.user.id, testUser.id)
  assert.equal(body.user.username, 'river_editor')
  assert.equal(body.user.displayName, 'River Editor')
  assert.equal(body.user.bio, 'A fictional profile.')
  assert.equal(body.user.email, testUser.email)
})

test('profile update rejects unauthorized fields', async () => {
  const response = await fetch(`${baseUrl}/api/users/me`, {
    method: 'PATCH',
    headers: {
      ...authHeaders,
      'Content-Type': 'application/json',
      Cookie: sessionCookie,
    },
    body: JSON.stringify({ email: 'changed@example.com' }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error.code, 'VALIDATION_ERROR')
  assert.equal(users.get(testUser.id).email, 'river.writer@example.com')
})

test('logout clears cookie with matching security attributes', async () => {
  const response = await postJson('/api/auth/logout', {}, sessionCookie)
  const setCookie = response.headers.get('set-cookie')

  assert.equal(response.status, 200)
  assert.match(setCookie, /snapblog_session=/)
  assert.match(setCookie, /Expires=/i)
  assert.match(setCookie, /HttpOnly/i)
  assert.match(setCookie, /SameSite=Lax/i)
  assert.match(setCookie, /Path=\//i)
  assert.equal((await response.json()).status, 'ok')
})

test('production session cookies use Secure and configured expiration', () => {
  const config = authConfig.getAuthConfig({
    JWT_SECRET: randomBytes(32).toString('base64url'),
    JWT_EXPIRES_IN: '1h',
    NODE_ENV: 'production',
  })
  const options = authConfig.getSessionCookieOptions(config)

  assert.equal(options.httpOnly, true)
  assert.equal(options.secure, true)
  assert.equal(options.sameSite, 'lax')
  assert.equal(options.path, '/')
  assert.equal(options.maxAge, 60 * 60 * 1000)
})

test('state-changing auth calls reject untrusted or missing origins and headers', async () => {
  const untrustedOrigin = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Origin: 'https://example.com', 'Content-Type': 'application/json', 'X-SnapBlog-Request': '1' },
    body: '{}',
  })
  assert.equal(untrustedOrigin.status, 403)

  const missingOrigin = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-SnapBlog-Request': '1' },
    body: '{}',
  })
  assert.equal(missingOrigin.status, 403)

  const missingHeader = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' },
    body: '{}',
  })
  assert.equal(missingHeader.status, 403)

  const wrongContentType = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173', 'Content-Type': 'text/plain', 'X-SnapBlog-Request': '1' },
    body: '{}',
  })
  assert.equal(wrongContentType.status, 415)
})

test('JWT configuration rejects missing and undersized secrets', () => {
  assert.throws(() => authConfig.getAuthConfig({ JWT_SECRET: '', JWT_EXPIRES_IN: '1h' }), /at least 32 bytes/)
  assert.throws(() => authConfig.getAuthConfig({ JWT_SECRET: 'too-short', JWT_EXPIRES_IN: '1h' }), /at least 32 bytes/)
})
