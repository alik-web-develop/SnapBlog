export function createDatabaseHealthController(checkDatabase) {
  return async function getDatabaseHealth(request, response) {
    try {
      await checkDatabase()
      response.status(200).json({
        status: 'ok',
        database: 'connected',
      })
    } catch {
      response.status(503).json({
        status: 'error',
        database: 'unavailable',
      })
    }
  }
}
