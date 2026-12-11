import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDemoSeedAuthor } from '../src/services/demoSeedService.js'

function createConnection(existingUsers) {
  const statements = []

  return {
    statements,
    async execute(sql, values) {
      statements.push({ sql, values })
      if (sql.startsWith('SELECT id, username, email')) return [existingUsers, []]
      if (sql.startsWith('INSERT INTO users')) return [{ affectedRows: 1 }, []]
      throw new Error('Unexpected SQL statement')
    },
  }
}

test('demo seed aborts on a username collision without inserting or attaching posts to that user', async () => {
  const connection = createConnection([{
    id: 'existing-account-id',
    username: 'snapblog_demo_author',
    email: 'unrelated@example.com',
  }])

  await assert.rejects(createDemoSeedAuthor(connection, { hash: async () => 'unused-hash' }), /identity conflicts/)
  assert.equal(connection.statements.filter((statement) => statement.sql.startsWith('INSERT')).length, 0)
})

test('demo seed aborts on an email collision without modifying the existing account', async () => {
  const connection = createConnection([{
    id: 'existing-account-id',
    username: 'unrelated_writer',
    email: 'demo.author@example.com',
  }])

  await assert.rejects(createDemoSeedAuthor(connection, { hash: async () => 'unused-hash' }), /identity conflicts/)
  assert.equal(connection.statements.filter((statement) => statement.sql.startsWith('INSERT')).length, 0)
})

test('demo seed creates a new dedicated account with a hash and never stores generated plaintext', async () => {
  const connection = createConnection([])
  let generatedPassword
  const userId = await createDemoSeedAuthor(connection, {
    hash: async (password) => {
      generatedPassword = password
      return 'scrypt-test-hash'
    },
  })
  const insert = connection.statements.find((statement) => statement.sql.startsWith('INSERT INTO users'))

  assert.match(userId, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i)
  assert.equal(insert.values[0], userId)
  assert.equal(insert.values[4], 'scrypt-test-hash')
  assert.notEqual(insert.values[4], generatedPassword)
  assert.equal(insert.values[1], 'snapblog_demo_author')
})
