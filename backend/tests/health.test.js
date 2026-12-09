import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'

process.env.NODE_ENV = 'test'
process.env.PORT = '5000'
process.env.HOST = '127.0.0.1'
process.env.FRONTEND_URL = 'http://localhost:5173'

let server
let baseUrl
let databaseAvailable = true

before(async () => {
  const { createApp } = await import('../src/services/app.js')
  const app = createApp({
    databaseCheck: async () => {
      if (!databaseAvailable) throw new Error('Private database details')
    },
  })

  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve)
    server.on('error', reject)
  })

  const address = server.address()
  baseUrl = `http://127.0.0.1:${address.port}`
})

after(async () => {
  if (!server) return

  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('GET /api/health returns HTTP 200', async () => {
  const response = await fetch(`${baseUrl}/api/health`)
  assert.equal(response.status, 200)
})

test('health response contains expected fields', async () => {
  const response = await fetch(`${baseUrl}/api/health`)
  const body = await response.json()

  assert.equal(body.status, 'ok')
  assert.equal(body.service, 'snapblog-backend')
  assert.equal(typeof body.timestamp, 'string')
  assert.equal(new Date(body.timestamp).toISOString(), body.timestamp)
  assert.equal(typeof body.uptime, 'number')
})

test('database health reports a successful injected connectivity check', async () => {
  databaseAvailable = true
  const response = await fetch(`${baseUrl}/api/health/db`)

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    status: 'ok',
    database: 'connected',
  })
})

test('database health reports unavailable without exposing internal errors', async () => {
  databaseAvailable = false
  const response = await fetch(`${baseUrl}/api/health/db`)
  const body = await response.json()

  assert.equal(response.status, 503)
  assert.deepEqual(body, {
    status: 'error',
    database: 'unavailable',
  })
  assert.doesNotMatch(JSON.stringify(body), /private|database details|password|stack/i)
  databaseAvailable = true
})

test('unknown routes return HTTP 404 JSON', async () => {
  const response = await fetch(`${baseUrl}/api/missing`)
  const body = await response.json()

  assert.equal(response.status, 404)
  assert.equal(body.error.code, 'NOT_FOUND')
  assert.equal(body.error.message, 'Route not found')
})

test('invalid JSON returns HTTP 400', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{invalid',
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error.code, 'INVALID_JSON')
})

test('oversized JSON returns HTTP 413', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ data: 'x'.repeat(110 * 1024) }),
  })
  const body = await response.json()

  assert.equal(response.status, 413)
  assert.equal(body.error.code, 'PAYLOAD_TOO_LARGE')
})

test('configured frontend origin receives CORS permission', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { origin: 'http://localhost:5173' },
  })

  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
})

test('unrelated origins do not receive CORS permission', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { origin: 'https://example.com' },
  })

  assert.equal(response.headers.get('access-control-allow-origin'), null)
})

test('security headers are present', async () => {
  const response = await fetch(`${baseUrl}/api/health`)

  assert.ok(response.headers.get('content-security-policy'))
  assert.ok(response.headers.get('x-content-type-options'))
})

test('X-Powered-By is absent', async () => {
  const response = await fetch(`${baseUrl}/api/health`)

  assert.equal(response.headers.get('x-powered-by'), null)
})
