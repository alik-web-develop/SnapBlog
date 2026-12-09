import process from 'node:process'
import { createApp } from './services/app.js'
import { env } from './config/env.js'
import { closeDatabasePool } from './config/database.js'

const server = createApp().listen(env.port, env.host, () => {
  console.log(`SnapBlog backend listening at http://${env.host}:${env.port}`)
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${env.port} is already in use.`)
  } else {
    console.error('Server failed to start.', error.message)
  }
  process.exitCode = 1
})

function shutdown(signal) {
  console.log(`${signal} received. Closing HTTP server.`)
  server.close(async (error) => {
    if (error) {
      console.error('Graceful shutdown failed.', error.message)
      process.exitCode = 1
      return
    }

    try {
      await closeDatabasePool()
    } catch {
      console.error('Database pool could not be closed cleanly.')
      process.exitCode = 1
    }

    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
