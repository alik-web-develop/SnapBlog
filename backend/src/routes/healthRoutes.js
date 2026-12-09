import { Router } from 'express'
import { getHealth } from '../controllers/healthController.js'
import { createDatabaseHealthController } from '../controllers/databaseHealthController.js'
import { checkDatabaseConnection } from '../config/database.js'

export function createHealthRoutes(databaseCheck = checkDatabaseConnection) {
	const router = Router()

	router.get('/health', getHealth)
	router.get('/health/db', createDatabaseHealthController(databaseCheck))

	return router
}

export const healthRoutes = createHealthRoutes()
